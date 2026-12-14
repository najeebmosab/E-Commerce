using ECommerce.Application.Abstractions;
using ECommerce.Application.Common;
using ECommerce.Application.Features.Customers;
using ECommerce.Domain.Customers;
using ECommerce.Infrastructure.Catalog;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Customers;

/// <summary>Every query is filtered by the caller, so another customer's address does not exist here.</summary>
public sealed class AddressService(AppDbContext db, ICurrentUser caller, TimeProvider time) : IAddressService
{
    private DateTime Now => time.GetUtcNow().UtcDateTime;

    private IQueryable<CustomerAddress> Mine => db.CustomerAddresses.Where(a => a.UserId == caller.UserId);

    public async Task<AddressList> ListAsync(CancellationToken cancellationToken)
    {
        var found = await Mine.AsNoTracking()
            .OrderByDescending(a => a.IsDefault).ThenBy(a => a.Id)
            .ToListAsync(cancellationToken);
        return new AddressList(found.Select(View).ToList());
    }

    public Task<Result<Address>> CreateAsync(AddressInput input, CancellationToken cancellationToken) =>
        WriteAsync<Address>(async () =>
        {
            var count = await Mine.CountAsync(cancellationToken);
            if (count >= AddressInput.MaxAddresses)
            {
                return CatalogSupport.Invalid([new FieldProblem("addresses", "out_of_range")]);
            }

            // The first address is the default whether or not it asks to be.
            var isDefault = count == 0 || input.IsDefault == true;
            if (isDefault && count > 0)
            {
                await ClearDefaultAsync(cancellationToken);
            }

            var now = Now;
            var address = new CustomerAddress { UserId = caller.UserId, IsDefault = isDefault, CreatedAtUtc = now };
            Apply(address, input, now);
            db.CustomerAddresses.Add(address);
            await db.SaveChangesAsync(cancellationToken);
            return View(address);
        }, cancellationToken);

    public Task<Result<Address>> UpdateAsync(int addressId, AddressInput input, CancellationToken cancellationToken) =>
        WriteAsync<Address>(async () =>
        {
            if (await Mine.SingleOrDefaultAsync(a => a.Id == addressId, cancellationToken) is not { } address)
            {
                return AppError.NotFound;
            }

            if (input.IsDefault == true && !address.IsDefault)
            {
                await ClearDefaultAsync(cancellationToken);
                address.IsDefault = true;
            }

            Apply(address, input, Now);
            await db.SaveChangesAsync(cancellationToken);
            return View(address);
        }, cancellationToken);

    public Task<Result<Done>> DeleteAsync(int addressId, CancellationToken cancellationToken) =>
        WriteAsync<Done>(async () =>
        {
            if (await Mine.SingleOrDefaultAsync(a => a.Id == addressId, cancellationToken) is not { } address)
            {
                return AppError.NotFound;
            }

            db.CustomerAddresses.Remove(address);
            await db.SaveChangesAsync(cancellationToken);
            // The oldest of those left takes over, so that there is always a default.
            if (address.IsDefault
                && await Mine.OrderBy(a => a.Id).FirstOrDefaultAsync(cancellationToken) is { } next)
            {
                next.IsDefault = true;
                next.UpdatedAtUtc = Now;
                await db.SaveChangesAsync(cancellationToken);
            }

            return new Done();
        }, cancellationToken);

    public Task<Result<Done>> SetDefaultAsync(int addressId, CancellationToken cancellationToken) =>
        WriteAsync<Done>(async () =>
        {
            if (await Mine.SingleOrDefaultAsync(a => a.Id == addressId, cancellationToken) is not { } address)
            {
                return AppError.NotFound;
            }

            if (!address.IsDefault)
            {
                await ClearDefaultAsync(cancellationToken);
                address.IsDefault = true;
                address.UpdatedAtUtc = Now;
                await db.SaveChangesAsync(cancellationToken);
            }

            return new Done();
        }, cancellationToken);

    private Task<Result<T>> WriteAsync<T>(Func<Task<Result<T>>> work, CancellationToken cancellationToken) =>
        db.InTransactionAsync(async () =>
        {
            await db.LockUserAsync(caller.UserId, cancellationToken);
            return await work();
        }, cancellationToken);

    // Before the new default is saved: the database allows one at any moment.
    private Task<int> ClearDefaultAsync(CancellationToken cancellationToken) =>
        Mine.Where(a => a.IsDefault).ExecuteUpdateAsync(set => set.SetProperty(a => a.IsDefault, false), cancellationToken);

    private static void Apply(CustomerAddress address, AddressInput input, DateTime now)
    {
        address.Label = input.Label!.Trim();
        address.RecipientName = input.RecipientName!.Trim();
        address.Phone = input.Phone!.Trim();
        address.City = input.City!.Trim();
        address.Street = input.Street!.Trim();
        address.Building = input.Building!.Trim();
        address.PostalCode = Optional(input.PostalCode);
        address.Notes = Optional(input.Notes);
        address.UpdatedAtUtc = now;
    }

    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    private static Address View(CustomerAddress a) => new(
        a.Id, a.Label, a.RecipientName, a.Phone, a.City, a.Street, a.Building, a.PostalCode, a.Notes, a.IsDefault);
}
