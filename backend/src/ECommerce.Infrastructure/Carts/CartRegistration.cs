using ECommerce.Application.Features.Carts;
using ECommerce.Application.Features.Customers;
using ECommerce.Infrastructure.Customers;
using Microsoft.Extensions.DependencyInjection;

namespace ECommerce.Infrastructure.Carts;

internal static class CartRegistration
{
    public static IServiceCollection AddCustomerShopping(this IServiceCollection services)
    {
        services.AddScoped<IAddressService, AddressService>();
        services.AddScoped<CartPricer>();
        services.AddScoped<ICartService, CartService>();
        return services;
    }
}
