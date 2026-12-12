namespace ECommerce.Application.Abstractions;

/// <summary>
/// The caller, taken from the validated access token. Ownership checks filter by <see cref="UserId"/>;
/// no endpoint accepts a user id from a customer.
/// </summary>
public interface ICurrentUser
{
    Guid UserId { get; }

    /// <summary>Who a change is recorded against. Null when the application acts by itself, as a seed does.</summary>
    Guid? ActorId => UserId;

    Guid SessionId { get; }
    string Role { get; }

    /// <summary>Ties an audit entry to the request and its log lines.</summary>
    string? CorrelationId { get; }
}
