namespace ECommerce.Application.Abstractions;

/// <summary>
/// The caller, taken from the validated access token. Ownership checks filter by <see cref="UserId"/>;
/// no endpoint accepts a user id from a customer.
/// </summary>
public interface ICurrentUser
{
    Guid UserId { get; }
    Guid SessionId { get; }
    string Role { get; }
}
