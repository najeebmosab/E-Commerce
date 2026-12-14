using System.ComponentModel.DataAnnotations;
using ECommerce.Application.Common;

namespace ECommerce.Application.Features.Customers;

/// <summary>An address as the customer enters it (BR-CHK-02).</summary>
public sealed class AddressInput
{
    public const int MaxAddresses = 10;

    [Required(ErrorMessage = "required"), MaxLength(40, ErrorMessage = "too_long")]
    public string? Label { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(100, ErrorMessage = "too_long")]
    public string? RecipientName { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(30, ErrorMessage = "too_long")]
    public string? Phone { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(80, ErrorMessage = "too_long")]
    public string? City { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(120, ErrorMessage = "too_long")]
    public string? Street { get; init; }

    [Required(ErrorMessage = "required"), MaxLength(40, ErrorMessage = "too_long")]
    public string? Building { get; init; }

    [MaxLength(20, ErrorMessage = "too_long")]
    public string? PostalCode { get; init; }

    [MaxLength(300, ErrorMessage = "too_long")]
    public string? Notes { get; init; }

    /// <summary>True makes this the default. Anything else leaves the choice of default as it is.</summary>
    public bool? IsDefault { get; init; }
}

public sealed record Address(
    int Id, string Label, string RecipientName, string Phone, string City, string Street, string Building,
    string? PostalCode, string? Notes, bool IsDefault);

public sealed record AddressList(IReadOnlyList<Address> Items);

/// <summary>
/// The caller's own address book (BR-USR-04). A customer with addresses always has exactly one default.
/// </summary>
public interface IAddressService
{
    Task<AddressList> ListAsync(CancellationToken cancellationToken);
    Task<Result<Address>> CreateAsync(AddressInput input, CancellationToken cancellationToken);
    Task<Result<Address>> UpdateAsync(int addressId, AddressInput input, CancellationToken cancellationToken);
    Task<Result<Done>> DeleteAsync(int addressId, CancellationToken cancellationToken);
    Task<Result<Done>> SetDefaultAsync(int addressId, CancellationToken cancellationToken);
}
