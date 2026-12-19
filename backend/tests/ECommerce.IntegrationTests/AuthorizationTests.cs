using System.Net;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace ECommerce.IntegrationTests;

public class AuthorizationTests(TestDatabase database)
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task Administration_is_for_administrators_only()
    {
        await using var app = new AuthHarness(database);
        var customer = await app.NewCustomerAsync();
        var admin = await app.NewAdminAsync();

        var anonymous = await app.SendAsync(HttpMethod.Get, "admin/test-probe");
        var asCustomer = await app.SendAsync(HttpMethod.Get, "admin/test-probe", bearer: customer.AccessToken);
        var asAdmin = await app.SendAsync(HttpMethod.Get, "admin/test-probe", bearer: admin.AccessToken);

        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.Status);
        Assert.Equal(HttpStatusCode.Forbidden, asCustomer.Status);
        Assert.Equal("forbidden", asCustomer.Code);
        Assert.Equal(HttpStatusCode.NoContent, asAdmin.Status);
    }

    [Fact]
    public async Task An_endpoint_that_says_nothing_requires_sign_in()
    {
        await using var app = new AuthHarness(database);

        Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(HttpMethod.Get, "unmarked-test-probe")).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await app.SendAsync(HttpMethod.Get, "no-such-thing")).Status);
    }

    /// <summary>SEC-06: a new endpoint that is not listed here fails this test.</summary>
    [Fact]
    public async Task Every_endpoint_has_the_access_the_authorization_matrix_gives_it()
    {
        await using var app = new AuthHarness(database);
        var expected = new SortedDictionary<string, string>(StringComparer.Ordinal)
        {
            ["GET api/v1/health"] = "public",
            ["POST api/v1/auth/register"] = "public",
            ["POST api/v1/auth/login"] = "public",
            ["POST api/v1/auth/refresh"] = "public",
            ["POST api/v1/auth/logout"] = "public",
            ["POST api/v1/auth/forgot-password"] = "public",
            ["POST api/v1/auth/reset-password"] = "public",
            ["GET api/v1/me"] = "signed-in",
            ["PUT api/v1/me"] = "signed-in",
            ["POST api/v1/me/password"] = "signed-in",
            ["GET api/v1/me/addresses"] = "Customer",
            ["POST api/v1/me/addresses"] = "Customer",
            ["PUT api/v1/me/addresses/{addressId:int}"] = "Customer",
            ["DELETE api/v1/me/addresses/{addressId:int}"] = "Customer",
            ["PUT api/v1/me/addresses/{addressId:int}/default"] = "Customer",
            ["POST api/v1/cart/preview"] = "public",
            ["GET api/v1/cart"] = "Customer",
            ["POST api/v1/cart/items"] = "Customer",
            ["PUT api/v1/cart/items/{variantId:int}"] = "Customer",
            ["DELETE api/v1/cart/items/{variantId:int}"] = "Customer",
            ["POST api/v1/cart/merge"] = "Customer",
            ["POST api/v1/checkout/quote"] = "Customer",
            ["POST api/v1/orders"] = "Customer",
            ["GET api/v1/orders"] = "Customer",
            ["GET api/v1/orders/{orderNumber}"] = "Customer",
            ["GET api/v1/orders/{orderNumber}/invoice"] = "Customer",
            ["POST api/v1/orders/{orderNumber}/cancel"] = "Customer",
            ["POST api/v1/orders/{orderNumber}/payment-attempts"] = "Customer",
            ["POST api/v1/payments/notifications"] = "public",
            ["POST api/v1/sim-gateway/sessions/{sessionReference}/complete"] = "Customer",
            ["GET api/v1/admin/orders"] = "Admin",
            ["GET api/v1/admin/orders/{orderNumber}"] = "Admin",
            ["POST api/v1/admin/orders/{orderNumber}/status"] = "Admin",
            ["POST api/v1/admin/orders/{orderNumber}/cancel"] = "Admin",
            ["POST api/v1/admin/orders/{orderNumber}/refunds"] = "Admin",
            ["GET api/v1/admin/orders/{orderNumber}/invoice"] = "Admin",
            ["GET api/v1/admin/coupons"] = "Admin",
            ["GET api/v1/admin/coupons/{couponId:int}"] = "Admin",
            ["POST api/v1/admin/coupons"] = "Admin",
            ["PUT api/v1/admin/coupons/{couponId:int}"] = "Admin",
            ["GET api/v1/categories"] = "public",
            ["GET api/v1/brands"] = "public",
            ["GET api/v1/store"] = "public",
            ["GET api/v1/products"] = "public",
            ["GET api/v1/products/{slug}"] = "public",
            ["GET api/v1/media/{storageKey}"] = "public",
            ["POST api/v1/admin/products/{productId:int}/images"] = "Admin",
            ["PUT api/v1/admin/products/{productId:int}/images/{imageId:int}"] = "Admin",
            ["DELETE api/v1/admin/products/{productId:int}/images/{imageId:int}"] = "Admin",
            ["GET api/v1/admin/brands"] = "Admin",
            ["GET api/v1/admin/products/{productId:int}"] = "Admin",
            ["GET api/v1/admin/products"] = "Admin",
            ["POST api/v1/admin/products"] = "Admin",
            ["PUT api/v1/admin/products/{productId:int}"] = "Admin",
            ["POST api/v1/admin/products/{productId:int}/status"] = "Admin",
            ["PUT api/v1/admin/products/{productId:int}/options"] = "Admin",
            ["POST api/v1/admin/products/{productId:int}/variants"] = "Admin",
            ["PUT api/v1/admin/products/{productId:int}/variants/{variantId:int}"] = "Admin",
            ["POST api/v1/admin/brands"] = "Admin",
            ["PUT api/v1/admin/brands/{brandId:int}"] = "Admin",
            ["DELETE api/v1/admin/brands/{brandId:int}"] = "Admin",
            ["GET api/v1/admin/categories"] = "Admin",
            ["POST api/v1/admin/categories"] = "Admin",
            ["PUT api/v1/admin/categories/{categoryId:int}"] = "Admin",
            ["DELETE api/v1/admin/categories/{categoryId:int}"] = "Admin",
            ["GET api/v1/admin/inventory"] = "Admin",
            ["POST api/v1/admin/inventory/{variantId:int}/adjustments"] = "Admin",
            ["GET api/v1/admin/inventory/{variantId:int}/movements"] = "Admin",
            ["GET api/v1/admin/dashboard"] = "Admin",
            ["GET api/v1/admin/dashboard/sales"] = "Admin",
            ["GET api/v1/admin/customers"] = "Admin",
            ["GET api/v1/admin/customers/{customerId:guid}"] = "Admin",
            ["POST api/v1/admin/customers/{customerId:guid}/deactivate"] = "Admin",
            ["POST api/v1/admin/customers/{customerId:guid}/reactivate"] = "Admin",
            ["GET api/v1/admin/settings"] = "Admin",
            ["PUT api/v1/admin/settings"] = "Admin",
            ["GET api/v1/admin/activity-log"] = "Admin",
        };

        var actual = new SortedDictionary<string, string>(StringComparer.Ordinal);
        foreach (var endpoint in app.Api.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>())
        {
            var route = endpoint.RoutePattern.RawText!.TrimStart('/');
            var methods = endpoint.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods;
            if (methods is null || !route.StartsWith("api/", StringComparison.Ordinal) || route.Contains("test-probe"))
            {
                continue;
            }

            var access = endpoint.Metadata.GetMetadata<IAllowAnonymous>() is not null ? "public"
                : endpoint.Metadata.GetOrderedMetadata<IAuthorizeData>().Select(a => a.Policy).FirstOrDefault(p => p is not null)
                    ?? "signed-in";
            actual[$"{methods.Single()} {route}"] = access;
        }

        Assert.Equal(expected, actual);
    }

    [Fact]
    public async Task The_profile_is_always_the_callers_own_and_the_role_cannot_be_changed()
    {
        await using var app = new AuthHarness(database);
        var mine = await app.NewCustomerAsync();
        var theirs = await app.NewCustomerAsync();

        var updated = await app.SendAsync(HttpMethod.Put, "me",
            new { fullName = "New Name", phone = "+972 50 000 0000", language = "he" }, mine.AccessToken);
        var escalation = await app.SendAsync(HttpMethod.Put, "me",
            new { fullName = "New Name", language = "en", role = "Admin" }, mine.AccessToken);

        Assert.Equal(HttpStatusCode.OK, updated.Status);
        Assert.Equal("he", updated.Json.GetProperty("language").GetString());
        Assert.Equal("Customer", updated.Json.GetProperty("role").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, escalation.Status);
        Assert.Equal("Test Customer", (await app.MeAsync(theirs.AccessToken)).Json.GetProperty("fullName").GetString());
        await using var db = app.Db();
        Assert.Equal(mine.Email, (await db.Users.SingleAsync(u => u.FullName == "New Name", Token)).Email);
    }

    [Theory]
    [InlineData("register")]
    [InlineData("login")]
    [InlineData("refresh")]
    [InlineData("forgot-password")]
    [InlineData("reset-password")]
    [InlineData("change-password")]
    public async Task Each_sensitive_endpoint_is_rate_limited(string policy)
    {
        await using var app = new AuthHarness(database, new() { [$"RateLimiting:Policies:{policy}"] = "2" });
        // Registration is the limited call in one case, so the account is only made when needed.
        var account = policy == "change-password" ? await app.NewCustomerAsync() : null;
        var email = AuthHarness.NewEmail();

        Task<Reply> Call(string address) => policy switch
        {
            "register" => app.RegisterAsync(AuthHarness.NewEmail()),
            "login" => app.LoginAsync(address),
            "refresh" => app.RefreshAsync("unknown"),
            "forgot-password" => app.SendAsync(HttpMethod.Post, "auth/forgot-password", new { email = address }),
            "reset-password" => app.SendAsync(HttpMethod.Post, "auth/reset-password",
                new { email = address, token = "abc", newPassword = AuthHarness.Password }),
            _ => app.SendAsync(HttpMethod.Post, "me/password",
                new { currentPassword = "wrong", newPassword = AuthHarness.Password }, account!.AccessToken),
        };

        var first = await Call(email);
        var second = await Call(email);
        var third = await Call(email);

        Assert.NotEqual(HttpStatusCode.TooManyRequests, first.Status);
        Assert.NotEqual(HttpStatusCode.TooManyRequests, second.Status);
        Assert.Equal(HttpStatusCode.TooManyRequests, third.Status);
        Assert.Equal("rate_limited", third.Code);
        Assert.NotNull(third.Message.Headers.RetryAfter);

        if (policy is "login" or "forgot-password" or "reset-password")
        {
            // Counted per address and e-mail, so another account is unaffected.
            Assert.NotEqual(HttpStatusCode.TooManyRequests, (await Call(AuthHarness.NewEmail())).Status);
        }
    }
}
