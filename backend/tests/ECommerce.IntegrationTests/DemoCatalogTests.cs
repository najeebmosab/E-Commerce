using System.Net;
using ECommerce.Application.Abstractions;
using ECommerce.Domain.Common;
using ECommerce.Infrastructure.Catalog;
using ECommerce.Infrastructure.Identity;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace ECommerce.IntegrationTests;

public class DemoCatalogTests
{
    [Fact]
    public async Task The_demo_catalog_is_added_once_through_the_real_services()
    {
        var cancellationToken = TestContext.Current.CancellationToken;
        // Its own database: the seed does nothing where another test has already made a catalog.
        var database = new TestDatabase();
        await database.InitializeAsync();
        try
        {
            await using var app = new AuthHarness(database);
            using var seeding = app.Api.WithWebHostBuilder(
                builder => builder.ConfigureTestServices(s => s.AddScoped<ICurrentUser, SeedActor>()));
            var images = Path.Combine(DemoFiles.RepositoryRoot(), "docs", "design", "final", "assets", "img");
            async Task<(bool Succeeded, string Message)> Seed()
            {
                using var scope = seeding.Services.CreateScope();
                return await scope.ServiceProvider.GetRequiredService<DemoCatalogSeeder>()
                    .SeedAsync(images, cancellationToken);
            }

            var first = await Seed();
            var second = await Seed();

            Assert.True(first.Succeeded, first.Message);
            Assert.Equal((true, "A catalog already exists. Nothing was changed."), second);
            await using var db = database.CreateContext();
            Assert.Equal(10, await db.Categories.CountAsync(cancellationToken));
            Assert.Equal(5, await db.Brands.CountAsync(cancellationToken));
            Assert.Equal(9, await db.Products.CountAsync(cancellationToken));
            Assert.Equal(14, await db.ProductVariants.CountAsync(cancellationToken));
            // Done by the system, with no account.
            Assert.True(await db.AuditLogEntries.AllAsync(
                e => e.ActorType == ActorType.System && e.ActorUserId == null, cancellationToken));
            var page = CatalogHarness.Expect(HttpStatusCode.OK, await app.SendAsync(HttpMethod.Get, "products"));
            // Nine products, of which one is a draft and one is archived.
            Assert.Equal(7, page.GetProperty("totalItems").GetInt32());
            Assert.Equal("Dune dome lamp", page.GetProperty("items")[0].GetProperty("name").GetString());
        }
        finally
        {
            await database.DisposeAsync();
        }
    }
}

internal static class DemoFiles
{
    public static string RepositoryRoot()
    {
        var folder = new DirectoryInfo(AppContext.BaseDirectory);
        while (folder is not null && !Directory.Exists(Path.Combine(folder.FullName, "docs", "design")))
        {
            folder = folder.Parent;
        }

        return folder?.FullName ?? throw new InvalidOperationException("The repository root was not found.");
    }
}
