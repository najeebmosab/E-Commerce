using ECommerce.Application.Features.Carts;
using ECommerce.Application.Features.Checkout;
using ECommerce.Application.Features.Coupons;
using ECommerce.Application.Features.Customers;
using ECommerce.Infrastructure.Checkout;
using ECommerce.Infrastructure.Coupons;
using ECommerce.Infrastructure.Customers;
using ECommerce.Application.Features.Orders;
using ECommerce.Infrastructure.Orders;
using Microsoft.Extensions.DependencyInjection;

namespace ECommerce.Infrastructure.Carts;

internal static class CartRegistration
{
    public static IServiceCollection AddCustomerShopping(this IServiceCollection services)
    {
        services.AddScoped<IAddressService, AddressService>();
        services.AddScoped<CartPricer>();
        services.AddScoped<ICartService, CartService>();
        services.AddScoped<ICheckoutService, CheckoutService>();
        services.AddScoped<ICouponService, CouponService>();
        services.AddScoped<IOrderService, OrderService>();
        services.AddScoped<IAdminOrderService, AdminOrderService>();
        services.AddScoped<OrderOperations>();
        services.AddScoped<OrderReader>();
        services.AddScoped<OrderExpirer>();
        services.AddSingleton<OrderExpiryService>();
        services.AddHostedService(provider => provider.GetRequiredService<OrderExpiryService>());
        services.AddSingleton<OrderEmailService>();
        services.AddHostedService(provider => provider.GetRequiredService<OrderEmailService>());
        return services;
    }
}
