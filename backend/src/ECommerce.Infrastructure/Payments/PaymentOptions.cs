using System.Security.Cryptography;
using System.Text;

namespace ECommerce.Infrastructure.Payments;

/// <summary>
/// The sandbox payment provider's settings. The secret is a development value kept in user secrets, never in a file
/// that is committed, and is used only to sign and check the simulator's notifications (SECURITY_ARCHITECTURE, Secrets).
/// </summary>
public sealed class PaymentOptions
{
    public const string Section = "Payments";
    public const int MinSecretLength = 32;

    public string GatewaySecret { get; set; } = "";

    /// <summary>The sandbox screen and the simulator exist only where this is on.</summary>
    public bool SimulatorEnabled { get; set; }

    /// <summary>Where the simulator posts its notification: this application's own public address.</summary>
    public string PublicBaseUrl { get; set; } = "https://localhost:7080";

    /// <summary>How long the delayed scenario waits.</summary>
    public int SimulatedDelaySeconds { get; set; } = 10;

    public bool HasUsableSecret => GatewaySecret.Length >= MinSecretLength;
}

/// <summary>The signature of a notification: <c>v1=</c> and the hex HMAC-SHA256 of <c>timestamp + "." + raw body</c>.</summary>
public static class PaymentSignature
{
    public const string TimestampHeader = "X-SimPay-Timestamp";
    public const string SignatureHeader = "X-SimPay-Signature";
    private const string Version = "v1=";

    /// <summary>A notification older or newer than this is refused, so a captured one cannot be replayed later.</summary>
    public static readonly TimeSpan Window = TimeSpan.FromMinutes(5);

    public static string Sign(string secret, long timestamp, ReadOnlySpan<byte> body)
    {
        var prefix = Encoding.UTF8.GetBytes(timestamp.ToString(System.Globalization.CultureInfo.InvariantCulture) + ".");
        var message = new byte[prefix.Length + body.Length];
        prefix.CopyTo(message, 0);
        body.CopyTo(message.AsSpan(prefix.Length));
        return Version + Convert.ToHexStringLower(HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), message));
    }

    /// <summary>Constant-time, over the raw bytes that were received.</summary>
    public static bool IsValid(string secret, long timestamp, ReadOnlySpan<byte> body, string? presented)
    {
        if (presented is null || !presented.StartsWith(Version, StringComparison.Ordinal))
        {
            return false;
        }

        var expected = Encoding.ASCII.GetBytes(Sign(secret, timestamp, body));
        var actual = Encoding.ASCII.GetBytes(presented);
        return expected.Length == actual.Length && CryptographicOperations.FixedTimeEquals(expected, actual);
    }
}
