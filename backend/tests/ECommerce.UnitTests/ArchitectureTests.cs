using System.Reflection;
using System.Xml.Linq;

namespace ECommerce.UnitTests;

/// <summary>Dependency directions from docs/architecture/BACKEND_ARCHITECTURE.md.</summary>
public class ArchitectureTests
{
    private static readonly Assembly Domain = typeof(ECommerce.Domain.Orders.Order).Assembly;
    private static readonly Assembly Application = typeof(ECommerce.Application.DependencyInjection).Assembly;
    private static readonly Assembly Infrastructure = typeof(ECommerce.Infrastructure.DependencyInjection).Assembly;

    private static string[] References(Assembly assembly) =>
        assembly.GetReferencedAssemblies().Select(a => a.Name!).ToArray();

    // "netstandard" is a facade of the base class library. The coverage tool adds a reference to it
    // while it measures.
    [Fact]
    public void Domain_references_only_the_base_class_library() =>
        Assert.All(References(Domain), name => Assert.True(name.StartsWith("System") || name == "netstandard", name));

    [Fact]
    public void Application_does_not_reference_infrastructure_api_web_or_database_provider() =>
        Assert.DoesNotContain(References(Application), name =>
            name is "ECommerce.Infrastructure" or "ECommerce.Api"
            || name.StartsWith("Microsoft.AspNetCore")
            || name.StartsWith("Microsoft.EntityFrameworkCore.SqlServer")
            || name.StartsWith("Microsoft.Data.SqlClient"));

    [Fact]
    public void Infrastructure_does_not_reference_the_api() =>
        Assert.DoesNotContain("ECommerce.Api", References(Infrastructure));

    // The compiler drops unused references from the assembly, so the project files are checked too.
    [Theory]
    [InlineData("ECommerce.Domain", "")]
    [InlineData("ECommerce.Application", "ECommerce.Domain")]
    [InlineData("ECommerce.Infrastructure", "ECommerce.Application,ECommerce.Domain")]
    [InlineData("ECommerce.Api", "ECommerce.Application,ECommerce.Infrastructure")]
    public void Project_references_follow_the_allowed_directions(string project, string expected)
    {
        var references = LoadProject(project).Descendants("ProjectReference")
            .Select(r => Path.GetFileNameWithoutExtension(r.Attribute("Include")!.Value.Replace('\\', '/')))
            .Order(StringComparer.Ordinal);

        Assert.Equal(expected, string.Join(',', references));
    }

    [Fact]
    public void Domain_project_has_no_package_or_framework_references()
    {
        var project = LoadProject("ECommerce.Domain");

        Assert.Empty(project.Descendants("PackageReference"));
        Assert.Empty(project.Descendants("FrameworkReference"));
    }

    private static XDocument LoadProject(string name)
    {
        var directory = new DirectoryInfo(AppContext.BaseDirectory);
        while (directory is not null && !File.Exists(Path.Combine(directory.FullName, "ECommerce.sln")))
        {
            directory = directory.Parent;
        }

        Assert.NotNull(directory);
        return XDocument.Load(Path.Combine(directory.FullName, "src", name, $"{name}.csproj"));
    }
}
