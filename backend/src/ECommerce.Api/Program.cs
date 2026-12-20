using System.Text.Json.Serialization;
using ECommerce.Api.Authentication;
using ECommerce.Api.Errors;
using ECommerce.Api.Health;
using ECommerce.Api.Middleware;
using ECommerce.Application;
using ECommerce.Application.Abstractions;
using ECommerce.Infrastructure;
using ECommerce.Infrastructure.Catalog;
using ECommerce.Infrastructure.Identity;
using ECommerce.Infrastructure.Persistence;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;

const int MaxJsonBodyBytes = 64 * 1024;
const string DevelopmentCors = "development";

var builder = WebApplication.CreateBuilder(args);

builder.WebHost.ConfigureKestrel(kestrel =>
{
    kestrel.AddServerHeader = false;
    kestrel.Limits.MaxRequestBodySize = MaxJsonBodyBytes;
});

builder.Logging.ClearProviders();
builder.Logging.AddJsonConsole(console =>
{
    console.IncludeScopes = true;
    console.UseUtcTimestamp = true;
    console.TimestampFormat = "O";
});

builder.Services.AddApplication().AddInfrastructure(builder.Configuration);
builder.Services.AddApiErrors();
builder.Services.AddTrustedForwardedHeaders(builder.Configuration);
builder.Services.AddApiAuthentication(builder.Configuration);
builder.Services.AddSingleton<EndpointRateLimiters>();
builder.Services.AddControllers().AddJsonOptions(json =>
{
    json.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    // Unknown members are refused, which prevents mass assignment.
    json.JsonSerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow;
});
builder.Services.AddOpenApi();
builder.Services.AddApiRateLimiting(builder.Configuration);
builder.Services.AddCatalogCache(builder.Configuration);
builder.Services.AddHealthChecks().AddCheck<DatabaseHealthCheck>("database", tags: [DatabaseHealthCheck.ReadyTag]);
builder.Services.AddHsts(hsts => hsts.MaxAge = TimeSpan.FromDays(365));

// The deployed application is same-origin and needs no CORS. Only development allows the listed origins.
if (builder.Environment.IsDevelopment())
{
    var origins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
    builder.Services.AddCors(cors => cors.AddPolicy(DevelopmentCors, policy => policy
        .WithOrigins(origins)
        .WithMethods("GET", "POST", "PUT", "DELETE")
        .WithHeaders("Content-Type", "Accept-Language", CorrelationIdMiddleware.HeaderName)
        .WithExposedHeaders(CorrelationIdMiddleware.HeaderName)));
}

if (args is ["seed-demo"] or ["expand-demo", ..] or ["repair-demo-pictures", ..])
{
    // There is no request to take the administrator from.
    builder.Services.AddScoped<ICurrentUser, SeedActor>();
}

var app = builder.Build();

if (args is ["seed-reference"])
{
    using var scope = app.Services.CreateScope();
    var inserted = await scope.ServiceProvider.GetRequiredService<ReferenceDataSeeder>().SeedAsync(CancellationToken.None);
    Console.WriteLine($"Reference data: {inserted} row(s) inserted.");
    return;
}

if (args is ["seed-admin"])
{
    using var scope = app.Services.CreateScope();
    var (succeeded, message) = await scope.ServiceProvider.GetRequiredService<AdminBootstrapper>()
        .CreateFirstAdminAsync(CancellationToken.None);
    Console.WriteLine(message);
    Environment.ExitCode = succeeded ? 0 : 1;
    return;
}

if (args is ["seed-demo"])
{
    if (app.Environment.IsProduction())
    {
        Console.WriteLine("The demo catalog is never added to a production database.");
        Environment.ExitCode = 1;
        return;
    }

    using var scope = app.Services.CreateScope();
    var (succeeded, message) = await scope.ServiceProvider.GetRequiredService<DemoCatalogSeeder>().SeedAsync(
        Path.Combine(
            app.Environment.ContentRootPath,
            app.Configuration["Demo:ImagesFolder"] ?? "../../../docs/design/final/assets/img"),
        CancellationToken.None);
    Console.WriteLine(message);
    Environment.ExitCode = succeeded ? 0 : 1;
    return;
}

// The larger demo catalog of tools/demo-catalog; `--dry-run` reports what it would add.
if (args is ["expand-demo"] or ["expand-demo", "--dry-run"])
{
    if (app.Environment.IsProduction())
    {
        Console.WriteLine("The demo catalog is never added to a production database.");
        Environment.ExitCode = 1;
        return;
    }

    using var scope = app.Services.CreateScope();
    var (succeeded, message) = await scope.ServiceProvider.GetRequiredService<DemoCatalogExpander>().ExpandAsync(
        Path.Combine(
            app.Environment.ContentRootPath,
            app.Configuration["Demo:ExpansionFolder"] ?? "App_Data/demo-expansion"),
        dryRun: args.Length > 1,
        Console.WriteLine,
        CancellationToken.None);
    Console.WriteLine(message);
    Environment.ExitCode = succeeded ? 0 : 1;
    return;
}

// Corrected demo pictures; `--dry-run` reports, `--rollback` puts the earlier ones back.
if (args is ["repair-demo-pictures"] or ["repair-demo-pictures", "--dry-run" or "--rollback"])
{
    if (app.Environment.IsProduction())
    {
        Console.WriteLine("Demo pictures are never changed in a production database.");
        Environment.ExitCode = 1;
        return;
    }

    using var scope = app.Services.CreateScope();
    var repairer = scope.ServiceProvider.GetRequiredService<DemoPictureRepairer>();
    var folder = Path.Combine(
        app.Environment.ContentRootPath, app.Configuration["Demo:RepairFolder"] ?? "App_Data/demo-repair");
    var (succeeded, message) = args is [_, "--rollback"]
        ? await repairer.RollbackAsync(folder, CancellationToken.None)
        : await repairer.RepairAsync(folder, dryRun: args.Length > 1, CancellationToken.None);
    Console.WriteLine(message);
    Environment.ExitCode = succeeded ? 0 : 1;
    return;
}

// A mistyped command must not fall through to starting the web server.
if (args is ["repair-demo-pictures", ..])
{
    Console.WriteLine("Use: repair-demo-pictures [--dry-run | --rollback]");
    Environment.ExitCode = 1;
    return;
}

if (args is ["expand-demo", ..])
{
    Console.WriteLine("Use: expand-demo [--dry-run]");
    Environment.ExitCode = 1;
    return;
}

app.UseTrustedForwardedHeaders();
app.UseMiddleware<CorrelationIdMiddleware>();
app.UseMiddleware<RequestLoggingMiddleware>();
app.UseMiddleware<SecurityHeadersMiddleware>();
app.UseExceptionHandler();
app.UseStatusCodePages();

if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseRouting();

if (app.Environment.IsDevelopment())
{
    app.UseCors(DevelopmentCors);
}

app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.UseCatalogCacheEviction();
app.UseOutputCache();

app.MapControllers();
app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false }).AllowAnonymous();
app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains(DatabaseHealthCheck.ReadyTag),
}).AllowAnonymous();

if (app.Environment.IsDevelopment())
{
    // Describes what is implemented. The design contract is docs/api/openapi.yaml.
    app.MapOpenApi().AllowAnonymous();
}

// An address that matches nothing is simply not found, rather than "sign in first".
app.MapFallback("{**path}", () => Results.NotFound()).AllowAnonymous();

app.Run();

/// <summary>Visible to the integration tests.</summary>
public partial class Program;
