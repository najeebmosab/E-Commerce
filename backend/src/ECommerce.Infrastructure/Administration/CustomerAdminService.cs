using ECommerce.Application.Common;
using ECommerce.Application.Features.Administration;
using ECommerce.Application.Features.Orders;
using ECommerce.Infrastructure.Auditing;
using ECommerce.Infrastructure.Catalog;
using ECommerce.Infrastructure.Identity;
using ECommerce.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace ECommerce.Infrastructure.Administration;

/// <summary>
/// An administrator's view of customers, and deactivation (T10, DEC-021). Only users in the Customer role exist
/// here: an administrator's account is 404 in every method, so nobody can lock out the administration.
/// </summary>
internal sealed class CustomerAdminService(
    AppDbContext db, IAdminOrderService orders, AuditTrail audit, TimeProvider time) : ICustomerAdminService
{
    private const int RecentOrderCount = 10;

    private IQueryable<ApplicationUser> Customers() =>
        from user in db.Users.AsNoTracking()
        where db.UserRoles.Any(link => link.UserId == user.Id
            && db.Roles.Any(role => role.Id == link.RoleId && role.Name == RoleNames.Customer))
        select user;

    private IQueryable<AdminCustomerSummary> Summaries(IQueryable<ApplicationUser> users) =>
        users.Select(u => new AdminCustomerSummary(
            u.Id, u.FullName, u.Email!, u.PhoneNumber, u.PreferredLanguage, u.CreatedAtUtc,
            db.Orders.Count(o => o.CustomerId == u.Id), u.IsActive, u.DeactivatedAtUtc));

    public async Task<AdminCustomerPage> ListAsync(CustomerQuery query, CancellationToken cancellationToken)
    {
        var found = Customers();
        if (query.Q?.Trim() is { Length: > 0 } text)
        {
            found = found.Where(u => u.FullName.Contains(text) || u.Email!.Contains(text));
        }

        if (query.Status == CustomerQuery.Active)
        {
            found = found.Where(u => u.IsActive);
        }
        else if (query.Status == CustomerQuery.Inactive)
        {
            found = found.Where(u => !u.IsActive);
        }

        var total = await found.CountAsync(cancellationToken);
        var items = await Summaries(found.OrderByDescending(u => u.CreatedAtUtc).ThenBy(u => u.Id)
                .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize))
            .ToListAsync(cancellationToken);
        return new AdminCustomerPage(items, query.Page, query.PageSize, total, (total + query.PageSize - 1) / query.PageSize);
    }

    public async Task<Result<AdminCustomer>> GetAsync(Guid id, CancellationToken cancellationToken) =>
        await DescribeAsync(id, cancellationToken) is { } found ? found : AppError.NotFound;

    public Task<Result<AdminCustomer>> DeactivateAsync(Guid id, CancellationToken cancellationToken) =>
        ChangeAsync(id, active: false, cancellationToken);

    public Task<Result<AdminCustomer>> ReactivateAsync(Guid id, CancellationToken cancellationToken) =>
        ChangeAsync(id, active: true, cancellationToken);

    /// <summary>
    /// One transaction: the user row is locked first (docs/database/TRANSACTION_STRATEGY.md), the account is
    /// switched, its security stamp changes, every open session ends and the audit entry is written, or nothing is.
    /// Doing it again changes and records nothing.
    /// </summary>
    private async Task<Result<AdminCustomer>> ChangeAsync(Guid id, bool active, CancellationToken cancellationToken)
    {
        var done = await db.InTransactionAsync<Done>(async () =>
        {
            if (!await Customers().AnyAsync(u => u.Id == id, cancellationToken))
            {
                return AppError.NotFound;
            }

            await db.LockUserAsync(id, cancellationToken);
            var user = await db.Users.SingleAsync(u => u.Id == id, cancellationToken);
            if (user.IsActive == active)
            {
                return default(Done);
            }

            var now = time.GetUtcNow().UtcDateTime;
            user.IsActive = active;
            user.DeactivatedAtUtc = active ? null : now;
            // Tokens and cookies issued before this moment stop being valid.
            user.SecurityStamp = Guid.NewGuid().ToString("N");
            if (!active)
            {
                await db.AuthSessions.Where(s => s.UserId == id && s.RevokedAtUtc == null).ExecuteUpdateAsync(
                    set => set.SetProperty(s => s.RevokedAtUtc, now)
                        .SetProperty(s => s.RevokedReason, SessionRevocationReason.Deactivated),
                    cancellationToken);
            }

            // The customer's id only: no name, e-mail or other personal data goes into the log.
            audit.Add(active ? "customer.reactivated" : "customer.deactivated", "User", id.ToString());
            await db.SaveChangesAsync(cancellationToken);
            return default(Done);
        }, cancellationToken);
        return done.Failure is { } failure ? failure : (await DescribeAsync(id, cancellationToken))!;
    }

    private async Task<AdminCustomer?> DescribeAsync(Guid id, CancellationToken cancellationToken)
    {
        var customer = await Summaries(Customers().Where(u => u.Id == id)).SingleOrDefaultAsync(cancellationToken);
        if (customer is null)
        {
            return null;
        }

        var recent = await orders.ListAsync(new AdminOrderQuery { CustomerId = id, PageSize = RecentOrderCount }, cancellationToken);
        return new AdminCustomer(customer, recent.Items);
    }
}
