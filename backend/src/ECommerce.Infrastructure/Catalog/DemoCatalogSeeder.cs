using ECommerce.Application.Common;
using ECommerce.Application.Features.Catalog;
using ECommerce.Domain.Catalog;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Catalog;

/// <summary>
/// The invented catalog of the design prototype, for looking at the application (seed data plan, part 3).
/// Everything goes through the same services and upload checks as the administration screens. It only adds,
/// and only to a database that has no catalog.
/// </summary>
public sealed class DemoCatalogSeeder(
    AppDbContext db, ICategoryService categories, IBrandService brands,
    IProductService products, IVariantService variants, IImageService images)
{
    public async Task<(bool Succeeded, string Message)> SeedAsync(string imagesFolder, CancellationToken cancellationToken)
    {
        if (await db.Categories.AnyAsync(cancellationToken) || await db.Brands.AnyAsync(cancellationToken)
            || await db.Products.AnyAsync(cancellationToken))
        {
            return (true, "A catalog already exists. Nothing was changed.");
        }

        // Checked before anything is written, so that a wrong folder does not leave half a catalog.
        var missing = Products.SelectMany(p => p.Pictures).Select(p => p.File)
            .FirstOrDefault(file => !File.Exists(Path.Combine(imagesFolder, file + ".png")));
        if (missing is not null)
        {
            return (false, $"The picture {missing}.png is not in {Path.GetFullPath(imagesFolder)}. Set Demo:ImagesFolder.");
        }

        var categoryIds = new Dictionary<string, int>();
        foreach (var category in Categories)
        {
            categoryIds[category.Key] = Value(await categories.CreateAsync(
                new CategoryInput
                {
                    Name = category.Name,
                    ParentId = category.Parent is null ? null : categoryIds[category.Parent],
                },
                cancellationToken)).Id;
        }

        var brandIds = new Dictionary<string, int>();
        foreach (var name in Brands)
        {
            brandIds[name] = Value(await brands.CreateAsync(new BrandInput { Name = name }, cancellationToken)).Id;
        }

        // Oldest first, so that "newest" shows them in the prototype's order.
        foreach (var demo in Products)
        {
            await AddAsync(demo, categoryIds[demo.Category], brandIds[demo.Brand], imagesFolder, cancellationToken);
        }

        return (true, $"Demo catalog added: {Categories.Length} categories, {Brands.Length} brands, {Products.Length} products.");
    }

    private async Task AddAsync(
        DemoProduct demo, int categoryId, int brandId, string imagesFolder, CancellationToken cancellationToken)
    {
        var product = Value(await products.CreateAsync(
            new ProductInput
            {
                Name = demo.Name,
                Description = demo.Description,
                CategoryId = categoryId,
                BrandId = brandId,
            },
            cancellationToken));

        var valueIds = new Dictionary<string, int>();
        if (demo.Options.Length > 0)
        {
            var withOptions = Value(await variants.SetOptionsAsync(
                product.Id,
                new OptionsInput
                {
                    RowVersion = product.RowVersion,
                    Options = demo.Options.Select(option => new OptionInput
                    {
                        Name = option.Name,
                        Values = option.Values
                            .Select(v => new OptionValueInput { Name = v.Name, SwatchHex = v.SwatchHex })
                            .ToList(),
                    }).ToList(),
                },
                cancellationToken));
            // They come back in the order they were given.
            foreach (var (option, stored) in demo.Options.Zip(withOptions.Options))
            {
                foreach (var (value, storedValue) in option.Values.Zip(stored.Values))
                {
                    valueIds[value.Key] = storedValue.Id;
                }
            }
        }

        foreach (var variant in demo.Variants)
        {
            Value(await variants.CreateAsync(
                product.Id,
                new VariantCreate
                {
                    Sku = variant.Sku,
                    Price = variant.Price,
                    InitialStock = variant.Stock,
                    OptionValueIds = variant.Values.Select(key => valueIds[key]).ToList(),
                },
                cancellationToken));
        }

        foreach (var picture in demo.Pictures)
        {
            var content = await File.ReadAllBytesAsync(
                Path.Combine(imagesFolder, picture.File + ".png"), cancellationToken);
            Value(await images.UploadAsync(
                product.Id,
                new NewImage(
                    new UploadedFile(picture.File + ".png", "image/png", content),
                    picture.Alt ?? demo.Name,
                    picture.Value is null ? null : valueIds[picture.Value]),
                cancellationToken));
        }

        foreach (var status in demo.Statuses)
        {
            var current = Value(await products.GetAsync(product.Id, cancellationToken));
            Value(await products.SetStatusAsync(
                product.Id,
                new ProductStatusRequest { Status = status, RowVersion = current.RowVersion },
                cancellationToken));
        }
    }

    private static T Value<T>(Result<T> result) => result.Failure is null
        ? result.Value!
        : throw new InvalidOperationException($"The demo catalog was refused: {result.Failure.Error}.");

    private sealed record DemoCategory(string Key, string? Parent, LocalizedText Name);

    private sealed record DemoValue(string Key, LocalizedText Name, string? SwatchHex = null);

    private sealed record DemoOption(LocalizedText Name, DemoValue[] Values);

    private sealed record DemoVariant(string Sku, decimal Price, int Stock, params string[] Values);

    private sealed record DemoPicture(string File, string? Value = null, LocalizedText? Alt = null);

    private sealed record DemoProduct(
        LocalizedText Name, LocalizedText Description, string Category, string Brand, DemoVariant[] Variants,
        DemoPicture[] Pictures, ProductStatus[] Statuses, DemoOption[] Options);

    private static LocalizedText Text(string en, string ar, string he) => new() { En = en, Ar = ar, He = he };

    private static readonly DemoCategory[] Categories =
    [
        new("lighting", null, Text("Lighting", "الإنارة", "תאורה")),
        new("table-lamps", "lighting", Text("Table lamps", "مصابيح الطاولة", "מנורות שולחן")),
        new("tableware", null, Text("Tableware", "أدوات المائدة", "כלי שולחן")),
        new("mugs", "tableware", Text("Mugs and teapots", "الأكواب والأباريق", "ספלים וקנקנים")),
        new("bowls", "tableware", Text("Bowls", "الأوعية", "קערות")),
        new("kitchen", null, Text("Kitchen", "المطبخ", "מטבח")),
        new("decor", null, Text("Decor", "الديكور", "עיצוב הבית")),
        new("vases", "decor", Text("Vases", "المزهريات", "אגרטלים")),
        new("furniture", null, Text("Furniture", "الأثاث", "רהיטים")),
        new("textiles", null, Text("Textiles", "المنسوجات", "טקסטיל")),
    ];

    private static readonly string[] Brands = ["Atelier Noor", "Kiln Nine", "Mitbach", "Etz Studio", "Loom House"];

    private static readonly LocalizedText LampText = Text(
        "A hand-glazed stoneware lamp with a deep dome that throws warm light downward, onto the table and away from your eyes.",
        "مصباح من الفخار المزجّج يدوياً، بقبّة عميقة توجّه ضوءاً دافئاً نحو الطاولة وبعيداً عن عينيك.",
        "מנורת קרמיקה בזיגוג ידני, עם כיפה עמוקה שמפזרת אור חם כלפי השולחן ולא אל העיניים.");

    private static DemoProduct Simple(
        LocalizedText name, LocalizedText description, string category, string brand, string picture, string sku,
        decimal price, int stock, params ProductStatus[] statuses) =>
        new(name, description, category, brand, [new(sku, price, stock)], [new(picture)], statuses, []);

    private static readonly DemoProduct[] Products =
    [
        Simple(Text("Midnight dome lamp", "مصباح القبّة الليلي", "מנורת כיפה חצות"), LampText,
            "table-lamps", "Atelier Noor", "lamp-ink", "LMP-MIDN", 359, 0,
            ProductStatus.Published, ProductStatus.Archived),
        Simple(Text("Basalt serving bowl", "وعاء تقديم بازلتي", "קערת הגשה בזלת"),
            Text("A wide serving bowl with a matte basalt glaze.", "وعاء تقديم واسع بطلاء بازلتي غير لامع.",
                "קערת הגשה רחבה בזיגוג בזלת מט."),
            "bowls", "Kiln Nine", "bowl", "TBL-BAS", 129, 0, ProductStatus.Published),
        Simple(Text("Three-leg oak stool", "مقعد بلوط بثلاث أرجل", "שרפרף אלון תלת-רגלי"),
            Text("A solid oak stool with three turned legs, finished with natural oil.",
                "مقعد من خشب البلوط المصمت بثلاث أرجل مخروطة وطلاء زيت طبيعي.",
                "שרפרף אלון מלא עם שלוש רגליים חרוטות, בגימור שמן טבעי."),
            "furniture", "Etz Studio", "stool", "FUR-OAK3", 420, 7, ProductStatus.Published),
        Simple(Text("Saffron teapot", "إبريق شاي زعفراني", "קנקן תה בגוון זעפרן"),
            Text("A one-litre teapot in a saffron glaze with a drip-free spout.",
                "إبريق شاي سعة لتر بطلاء زعفراني وفوهة لا تقطر.", "קנקן תה של ליטר בזיגוג זעפרן עם פיה שאינה מטפטפת."),
            "mugs", "Mitbach", "teapot", "TBL-SAFF", 240, 18, ProductStatus.Published),
        Simple(Text("Cobalt stoneware mug", "كوب فخار أزرق كوبالت", "ספל קרמיקה כחול קובלט"),
            Text("A heavy cobalt mug with a wide handle that keeps coffee warm.",
                "كوب أزرق متين بمقبض عريض يحفظ دفء القهوة.", "ספל כחול כבד עם ידית רחבה ששומר על חום הקפה."),
            "mugs", "Mitbach", "mug", "TBL-COB", 59, 112, ProductStatus.Published),
        Simple(Text("Ribbed sage vase", "مزهرية مضلّعة بلون المريمية", "אגרטל מצולע ירוק מרווה"),
            Text("A ribbed vase in a soft sage glaze, tall enough for a few long stems.",
                "مزهرية مضلّعة بطلاء بلون المريمية، تتسع لبضع سيقان طويلة.",
                "אגרטל מצולע בזיגוג ירוק מרווה, בגובה שמתאים לכמה גבעולים ארוכים."),
            "vases", "Kiln Nine", "vase", "DCR-RIB", 149, 4, ProductStatus.Published),
        Simple(Text("Speckled pour-over set", "طقم تقطير القهوة المرقّط", "סט חליטה מנוקד"),
            Text("A speckled stoneware dripper and carafe that brews two unhurried cups.",
                "مقطّر وإبريق من الفخار المرقّط يكفيان لفنجانين على مهل.", "מטפטף וקנקן מקרמיקה מנוקדת, לשתי כוסות בנחת."),
            "kitchen", "Kiln Nine", "carafe", "KIT-POUR", 189, 41, ProductStatus.Published),
        new(Text("Dune dome lamp", "مصباح ديون القبّة", "מנורת כיפה דיונה"), LampText, "table-lamps", "Atelier Noor",
            [
                new("LMP-DUNE-CHALK-S", 389, 9, "chalk", "small"), new("LMP-DUNE-CHALK-L", 489, 6, "chalk", "large"),
                new("LMP-DUNE-RUST-S", 389, 5, "rust", "small"), new("LMP-DUNE-RUST-L", 489, 0, "rust", "large"),
                new("LMP-DUNE-INK-S", 389, 2, "ink", "small"), new("LMP-DUNE-INK-L", 489, 1, "ink", "large"),
            ],
            [new("lamp", "chalk"), new("lamp-rust", "rust"), new("lamp-ink", "ink"), new("lamp-low"), new("lamp-top")],
            [ProductStatus.Published],
            [
                new(Text("Colour", "اللون", "צבע"),
                [
                    new("chalk", Text("Chalk", "طباشيري", "גיר"), "#E9E3D6"),
                    new("rust", Text("Rust", "صدئي", "חלודה"), "#9C4A2F"),
                    new("ink", Text("Ink", "حبري", "דיו"), "#262C38"),
                ]),
                new(Text("Size", "الحجم", "גודל"),
                [
                    new("small", Text("Small", "صغير", "קטן")),
                    new("large", Text("Large", "كبير", "גדול")),
                ]),
            ]),
        Simple(Text("Walnut pepper mill", "مطحنة فلفل من خشب الجوز", "מטחנת פלפל מעץ אגוז"),
            Text("A walnut pepper mill with a ceramic grinder.", "مطحنة فلفل من خشب الجوز بآلية طحن خزفية.",
                "מטחנת פלפל מעץ אגוז עם מנגנון קרמי."),
            "kitchen", "Etz Studio", "mill", "KIT-MILL", 115, 3),
    ];
}
