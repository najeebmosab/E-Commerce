using System.Buffers.Binary;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using SkiaSharp;
using static ECommerce.IntegrationTests.CatalogHarness;

namespace ECommerce.IntegrationTests;

public class ImageTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private static byte[] Picture(int width, int height, SKEncodedImageFormat format = SKEncodedImageFormat.Png)
    {
        using var bitmap = new SKBitmap(width, height);
        using (var canvas = new SKCanvas(bitmap))
        {
            canvas.Clear(SKColors.SteelBlue);
            using var paint = new SKPaint { Color = SKColors.Orange };
            canvas.DrawRect(0, 0, width / 2f, height / 2f, paint);
        }

        using var data = bitmap.Encode(format, 90);
        return data.ToArray();
    }

    /// <summary>A JPEG carrying EXIF data: a camera orientation and a text that stands for private details.</summary>
    private static byte[] CameraPhoto(int width, int height, ushort orientation, string secret)
    {
        var text = Encoding.ASCII.GetBytes(secret + "\0");
        var tiff = new MemoryStream();
        void U16(ushort v) => tiff.Write([(byte)v, (byte)(v >> 8)]);
        void U32(uint v) { U16((ushort)v); U16((ushort)(v >> 16)); }
        tiff.Write("II"u8);
        U16(42);
        U32(8);
        U16(2);
        U16(0x010E); U16(2); U32((uint)text.Length); U32(8 + 2 + (2 * 12) + 4); // ImageDescription
        U16(0x0112); U16(3); U32(1); U16(orientation); U16(0); // Orientation
        U32(0);
        tiff.Write(text);

        var payload = "Exif\0\0"u8.ToArray().Concat(tiff.ToArray()).ToArray();
        var jpeg = Picture(width, height, SKEncodedImageFormat.Jpeg);
        var length = payload.Length + 2;
        return [0xFF, 0xD8, 0xFF, 0xE1, (byte)(length >> 8), (byte)length, .. payload, .. jpeg[2..]];
    }

    /// <summary>A small PNG whose header claims enormous dimensions.</summary>
    private static byte[] Bomb(int width, int height)
    {
        var png = Picture(1, 1);
        // The header chunk: type at 12, width at 16, height at 20, checksum at 29.
        BinaryPrimitives.WriteInt32BigEndian(png.AsSpan(16), width);
        BinaryPrimitives.WriteInt32BigEndian(png.AsSpan(20), height);
        var crc = 0xFFFFFFFFu;
        foreach (var b in png.AsSpan(12, 17))
        {
            crc ^= b;
            for (var i = 0; i < 8; i++)
            {
                crc = (crc & 1) != 0 ? (crc >> 1) ^ 0xEDB88320u : crc >> 1;
            }
        }

        BinaryPrimitives.WriteUInt32BigEndian(png.AsSpan(29), ~crc);
        return png;
    }

    private static async Task<Reply> UploadAsync(
        AuthHarness app, string? token, int productId, byte[] content, string fileName = "photo.png",
        string contentType = "image/png", string? alt = "A lamp", int? optionValueId = null)
    {
        var form = new MultipartFormDataContent();
        var file = new ByteArrayContent(content);
        file.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        form.Add(file, "file", fileName);
        if (alt is not null)
        {
            form.Add(new StringContent(alt), "altEn");
        }

        if (optionValueId is { } value)
        {
            form.Add(new StringContent(value.ToString()), "optionValueId");
        }

        var request = new HttpRequestMessage(HttpMethod.Post, $"/api/v1/admin/products/{productId}/images") { Content = form };
        if (token is not null)
        {
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        }

        var response = await app.Client.SendAsync(request, Token);
        return new Reply(response.StatusCode, await response.Content.ReadAsStringAsync(Token), null, response);
    }

    private static int StoredFiles(AuthHarness app) =>
        Directory.Exists(app.Api.MediaFolder) ? Directory.GetFiles(app.Api.MediaFolder).Length : 0;

    private static async Task<(byte[] Content, HttpResponseMessage Response)> DownloadAsync(AuthHarness app, string url)
    {
        var response = await app.Client.GetAsync(url, Token);
        return (await response.Content.ReadAsByteArrayAsync(Token), response);
    }

    private static List<JsonElement> Images(JsonElement product) =>
        product.GetProperty("images").EnumerateArray().ToList();

    [Fact]
    public async Task A_camera_photo_is_stored_as_a_small_upright_webp_without_its_metadata()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);
        var photo = CameraPhoto(2400, 1200, orientation: 6, secret: "SECRET-LOCATION");

        var image = Expect(HttpStatusCode.Created, await UploadAsync(
            app, admin.AccessToken, product.Id(), photo, "../../evil name.JPG", "image/jpeg"));

        var url = image.GetProperty("url").GetString()!;
        Assert.Matches(@"\A/api/v1/media/[0-9a-f]{32}\.webp\z", url);
        Assert.True(image.GetProperty("isPrimary").GetBoolean());

        var (stored, response) = await DownloadAsync(app, url);
        Assert.Equal("image/webp", response.Content.Headers.ContentType!.MediaType);
        Assert.Contains("nosniff", response.Headers.GetValues("X-Content-Type-Options"));
        Assert.Contains("immutable", response.Headers.CacheControl!.ToString());
        using var codec = SKCodec.Create(SKData.CreateCopy(stored));
        Assert.Equal(SKEncodedImageFormat.Webp, codec.EncodedFormat);
        // Turned a quarter, as the camera recorded, and scaled so that the longest side is 1600.
        Assert.Equal((800, 1600), (codec.Info.Width, codec.Info.Height));
        var text = Encoding.Latin1.GetString(stored);
        Assert.DoesNotContain("SECRET-LOCATION", text);
        Assert.DoesNotContain("Exif", text);
        Assert.Equal(1, StoredFiles(app));
    }

    [Fact]
    public async Task A_listed_narrower_width_is_served_and_nothing_else_is_produced()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);
        var image = Expect(HttpStatusCode.Created,
            await UploadAsync(app, admin.AccessToken, product.Id(), Picture(900, 600)));
        var url = image.GetProperty("url").GetString()!;
        var copies = Path.Combine(app.Api.MediaFolder, "sizes");

        async Task<(int Width, int Height)> SizeOf(string address)
        {
            var (content, response) = await DownloadAsync(app, address);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            Assert.Contains("immutable", response.Headers.CacheControl!.ToString());
            using var codec = SKCodec.Create(SKData.CreateCopy(content));
            return (codec.Info.Width, codec.Info.Height);
        }

        Assert.Equal((320, 213), await SizeOf(url + "?w=320"));
        Assert.Equal((800, 533), await SizeOf(url + "?w=800"));
        Assert.Equal((900, 600), await SizeOf(url));
        Assert.Equal((320, 213), await SizeOf(url + "?w=320"));
        Assert.Equal(2, Directory.GetFiles(copies).Length);

        foreach (var width in new[] { "321", "0", "-320", "100000" })
        {
            var (_, refused) = await DownloadAsync(app, url + "?w=" + width);
            Assert.Equal(HttpStatusCode.NotFound, refused.StatusCode);
        }

        var (_, notANumber) = await DownloadAsync(app, url + "?w=abc");
        Assert.Equal(HttpStatusCode.BadRequest, notANumber.StatusCode);
        Assert.Equal(2, Directory.GetFiles(copies).Length);

        // A picture narrower than asked is given as it is.
        var second = Expect(HttpStatusCode.Created,
            await UploadAsync(app, admin.AccessToken, product.Id(), Picture(200, 200)));
        Assert.Equal((200, 200), await SizeOf(second.GetProperty("url").GetString()! + "?w=320"));

        // Deleting a picture takes its copies with it.
        var deleted = await app.SendAsync(
            HttpMethod.Delete, $"admin/products/{product.Id()}/images/{image.Id()}", bearer: admin.AccessToken);
        Assert.Equal(HttpStatusCode.NoContent, deleted.Status);
        Assert.Empty(Directory.GetFiles(copies));
        var (_, gone) = await DownloadAsync(app, url + "?w=320");
        Assert.Equal(HttpStatusCode.NotFound, gone.StatusCode);
    }

    [Fact]
    public async Task Anything_appended_to_a_picture_is_left_behind()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);
        byte[] polyglot = [.. Picture(40, 30), .. "<script>alert(1)</script>"u8];

        var image = Expect(HttpStatusCode.Created, await UploadAsync(app, admin.AccessToken, product.Id(), polyglot));

        var (stored, _) = await DownloadAsync(app, image.GetProperty("url").GetString()!);
        Assert.DoesNotContain("<script>", Encoding.Latin1.GetString(stored));
    }

    [Fact]
    public async Task Files_that_are_not_what_they_say_or_not_readable_are_refused()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);
        var png = Picture(400, 300);
        var jpeg = Picture(400, 300, SKEncodedImageFormat.Jpeg);
        var webp = Picture(400, 300, SKEncodedImageFormat.Webp);
        Task<Reply> Send(byte[] content, string name, string type) =>
            UploadAsync(app, admin.AccessToken, product.Id(), content, name, type);

        foreach (var reply in new[]
        {
            await Send("<svg xmlns='http://www.w3.org/2000/svg'/>"u8.ToArray(), "a.svg", "image/svg+xml"),
            await Send("<svg/>"u8.ToArray(), "a.png", "image/png"),
            await Send(png, "a.jpg", "image/png"),
            await Send(png, "a.jpg", "image/jpeg"),
            await Send(png, "a.exe", "image/png"),
            await Send("GIF89a..."u8.ToArray(), "a.gif", "image/gif"),
        })
        {
            Assert.Equal("unsupported_media_type", reply.Code);
            Assert.Equal(HttpStatusCode.UnsupportedMediaType, reply.Status);
        }

        foreach (var reply in new[]
        {
            // Truncated.
            await Send(png[..(png.Length / 2)], "a.png", "image/png"),
            await Send(jpeg[..(jpeg.Length / 2)], "a.jpg", "image/jpeg"),
            await Send(webp[..(webp.Length / 2)], "a.webp", "image/webp"),
            // The right first bytes and nothing behind them.
            await Send([.. png[..8], .. new byte[64]], "a.png", "image/png"),
            await Send([0xFF, 0xD8, 0xFF, 1, 2, 3], "a.jpg", "image/jpeg"),
            // Above 25 megapixels.
            await Send(Bomb(30_000, 30_000), "a.png", "image/png"),
            await Send(Bomb(5_001, 5_000), "a.png", "image/png"),
        })
        {
            Assert.Equal("invalid_image", reply.Code);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, reply.Status);
        }

        Assert.Equal(0, StoredFiles(app));
    }

    [Fact]
    public async Task An_oversized_upload_is_refused()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);
        byte[] Padded(int length)
        {
            var content = new byte[length];
            Picture(10, 10).CopyTo(content, 0);
            return content;
        }

        var justOver = await UploadAsync(app, admin.AccessToken, product.Id(), Padded((5 * 1024 * 1024) + 1));
        var farOver = await UploadAsync(app, admin.AccessToken, product.Id(), Padded(7 * 1024 * 1024));

        Assert.Equal((HttpStatusCode.RequestEntityTooLarge, "file_too_large"), (justOver.Status, justOver.Code));
        Assert.Equal((HttpStatusCode.RequestEntityTooLarge, "file_too_large"), (farOver.Status, farOver.Code));
        Assert.Equal(0, StoredFiles(app));
    }

    [Fact]
    public async Task Only_an_administrator_can_upload()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var customer = await app.NewCustomerAsync();
        var product = await app.NewProductAsync(admin);

        var anonymous = await UploadAsync(app, null, product.Id(), Picture(10, 10));
        var shopper = await UploadAsync(app, customer.AccessToken, product.Id(), Picture(10, 10));

        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.Status);
        Assert.Equal(HttpStatusCode.Forbidden, shopper.Status);
        Assert.Equal(0, StoredFiles(app));
    }

    [Theory]
    [InlineData("..%2f..%2fappsettings.json")]
    [InlineData("..%5c..%5cappsettings.json")]
    [InlineData("%2e%2e%2fappsettings.json")]
    [InlineData("0123456789abcdef0123456789abcdef.png")]
    [InlineData("0123456789abcdef0123456789abcdef.webp")]
    [InlineData("C:%5cWindows%5cwin.ini")]
    public async Task A_media_address_reaches_only_stored_images(string key)
    {
        await using var app = new AuthHarness(database);

        var reply = await app.SendAsync(HttpMethod.Get, "media/" + key);

        Assert.Equal(HttpStatusCode.NotFound, reply.Status);
    }

    [Fact]
    public async Task An_upload_needs_alternative_text_and_a_value_of_this_product()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);
        var other = await app.NewProductAsync(admin);
        var withOptions = Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Put, $"admin/products/{other.Id()}/options",
            new
            {
                options = new[] { new { name = Text("Colour"), values = new[] { new { name = Text("Red") } } } },
                rowVersion = other.Version(),
            },
            admin.AccessToken));
        var foreign = withOptions.GetProperty("options")[0].GetProperty("values")[0].Id();

        var noAlt = await UploadAsync(app, admin.AccessToken, product.Id(), Picture(10, 10), alt: null);
        var wrongValue = await UploadAsync(app, admin.AccessToken, product.Id(), Picture(10, 10), optionValueId: foreign);
        var unknown = await UploadAsync(app, admin.AccessToken, int.MaxValue, Picture(10, 10));

        Assert.True(noAlt.Json.GetProperty("errors").TryGetProperty("alt.en", out _), noAlt.Body);
        Assert.True(wrongValue.Json.GetProperty("errors").TryGetProperty("optionValueId", out _), wrongValue.Body);
        Assert.Equal(HttpStatusCode.NotFound, unknown.Status);
        Assert.Equal(0, StoredFiles(app));
    }

    [Fact]
    public async Task Uploads_at_the_same_moment_keep_the_limit_and_one_primary()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);

        var replies = await Task.WhenAll(
            Enumerable.Range(0, 11).Select(_ => UploadAsync(app, admin.AccessToken, product.Id(), Picture(200, 200))));

        Assert.Equal(8, replies.Count(r => r.Status == HttpStatusCode.Created));
        Assert.Equal(3, replies.Count(r => r.Status == HttpStatusCode.BadRequest));
        var images = Images(await app.GetProductAsync(admin, product.Id()));
        Assert.Equal(8, images.Count);
        Assert.Single(images, i => i.GetProperty("isPrimary").GetBoolean());
        Assert.Equal(8, images.Select(i => i.GetProperty("sortOrder").GetInt32()).Distinct().Count());
        // Nothing is left of the refused ones.
        Assert.Equal(8, StoredFiles(app));
    }

    [Fact]
    public async Task The_primary_picture_moves_and_the_last_one_of_a_published_product_stays()
    {
        await using var app = new AuthHarness(database);
        var admin = await app.NewAdminAsync();
        var product = await app.NewProductAsync(admin);
        var first = Expect(HttpStatusCode.Created, await UploadAsync(app, admin.AccessToken, product.Id(), Picture(10, 10)));
        var second = Expect(HttpStatusCode.Created, await UploadAsync(app, admin.AccessToken, product.Id(), Picture(10, 10)));
        string Path(JsonElement image) => $"admin/products/{product.Id()}/images/{image.Id()}";
        object Change(bool isPrimary) => new { alt = Text("New words", ar: "كلمات"), isPrimary, sortOrder = 5 };

        var dropped = await app.SendAsync(HttpMethod.Put, Path(first), Change(false), admin.AccessToken);
        var promoted = Expect(HttpStatusCode.OK,
            await app.SendAsync(HttpMethod.Put, Path(second), Change(true), admin.AccessToken));

        Assert.Equal(HttpStatusCode.BadRequest, dropped.Status);
        Assert.True(promoted.GetProperty("isPrimary").GetBoolean());
        Assert.Equal("كلمات", promoted.GetProperty("alt").GetProperty("ar").GetString());
        var images = Images(await app.GetProductAsync(admin, product.Id()));
        Assert.Single(images, i => i.GetProperty("isPrimary").GetBoolean());

        await app.AddImageAndVariantAsync(product.Id());
        await using (var db = app.Db())
        {
            await db.ProductImages.Where(i => i.ProductId == product.Id() && i.SizeBytes == 1).ExecuteDeleteAsync(Token);
        }

        var current = await app.GetProductAsync(admin, product.Id());
        Expect(HttpStatusCode.OK, await app.SetStatusAsync(admin, product.Id(), "Published", current.Version()));
        var removedPrimary = await app.SendAsync(HttpMethod.Delete, Path(second), bearer: admin.AccessToken);
        var last = await app.SendAsync(HttpMethod.Delete, Path(first), bearer: admin.AccessToken);

        Assert.Equal(HttpStatusCode.NoContent, removedPrimary.Status);
        Assert.Equal("publish_requirements_not_met", last.Code);
        var left = Assert.Single(Images(await app.GetProductAsync(admin, product.Id())));
        Assert.Equal(first.Id(), left.Id());
        Assert.True(left.GetProperty("isPrimary").GetBoolean());
        Assert.Equal(1, StoredFiles(app));
        var gone = await app.Client.GetAsync(second.GetProperty("url").GetString(), Token);
        Assert.Equal(HttpStatusCode.NotFound, gone.StatusCode);
    }
}
