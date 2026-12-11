namespace ECommerce.Application.Abstractions;

public interface IDatabaseStatus
{
    /// <summary>True when the database answers, has every migration and uses read-committed snapshot.</summary>
    Task<bool> IsReadyAsync(CancellationToken cancellationToken);
}
