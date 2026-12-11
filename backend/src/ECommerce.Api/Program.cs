using System.Text.Json.Serialization;
using ECommerce.Api.Errors;
using ECommerce.Api.Health;
using ECommerce.Api.Middleware;
using ECommerce.Application;
using ECommerce.Infrastructure;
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
builder.Services.AddControllers().AddJsonOptions(json =>
{
    json.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    // Unknown members are refused, which prevents mass assignment.
    json.JsonSerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow;
});
builder.Services.AddOpenApi();
builder.Services.AddApiRateLimiting(builder.Configuration);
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

var app = builder.Build();

if (args is ["seed-reference"])
{
    using var scope = app.Services.CreateScope();
    var inserted = await scope.ServiceProvider.GetRequiredService<ReferenceDataSeeder>().SeedAsync(CancellationToken.None);
    Console.WriteLine($"Reference data: {inserted} row(s) inserted.");
    return;
}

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

app.MapControllers();
app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false });
app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains(DatabaseHealthCheck.ReadyTag),
});

if (app.Environment.IsDevelopment())
{
    // Describes what is implemented. The design contract is docs/api/openapi.yaml.
    app.MapOpenApi();
}

app.Run();

/// <summary>Visible to the integration tests.</summary>
public partial class Program;
