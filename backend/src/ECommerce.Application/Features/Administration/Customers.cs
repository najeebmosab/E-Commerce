using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Orders;

namespace ECommerce.Application.Features.Administration;

public sealed class CustomerQuery
{
    public const string Active = "active";
    public const string Inactive = "inactive";

    /// <summary>Part of the name or of the e-mail address.</summary>
    [MaxLength(100, ErrorMessage = "too_long")]
    public string? Q { get; init; }

    [AllowedValues(Active, Inactive, null, ErrorMessage = "not_allowed")]
    public string? Status { get; init; }

    [Range(1, 100000, ErrorMessage = "out_of_range")]
    public int Page { get; init; } = 1;

    [Range(1, 100, ErrorMessage = "out_of_range")]
    public int PageSize { get; init; } = 20;
}

/// <summary>What an administrator may see of a customer. There is no credential, token, stamp or lockout detail.</summary>
/// <param name="OrderCount">Every order of the customer, whatever its status.</param>
public sealed record AdminCustomerSummary(
    Guid Id, string FullName, string Email, string? Phone, string Language, DateTime JoinedAt, long OrderCount,
    bool IsActive, DateTime? DeactivatedAt);

public sealed record AdminCustomerPage(
    IReadOnlyList<AdminCustomerSummary> Items, int Page, int PageSize, int TotalItems, int TotalPages);

public sealed record AdminCustomer(AdminCustomerSummary Customer, IReadOnlyList<AdminOrderSummary> RecentOrders);

/// <summary>Customer administration (BR-USR-05, T10). An administrator's account is never a customer here.</summary>
public interface ICustomerAdminService
{
    Task<AdminCustomerPage> ListAsync(CustomerQuery query, CancellationToken cancellationToken);
    Task<Result<AdminCustomer>> GetAsync(Guid id, CancellationToken cancellationToken);
    Task<Result<AdminCustomer>> DeactivateAsync(Guid id, CancellationToken cancellationToken);
    Task<Result<AdminCustomer>> ReactivateAsync(Guid id, CancellationToken cancellationToken);
}
