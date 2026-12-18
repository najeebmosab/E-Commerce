using ECommerce.Application.Features.Coupons;
using Microsoft.AspNetCore.Mvc;

namespace ECommerce.Api.Controllers;

[Route("api/v1/admin/coupons")]
public sealed class AdminCouponsController(ICouponService coupons) : AdminControllerBase
{
    [HttpGet(Name = "adminListCoupons")]
    [ProducesResponseType<CouponPage>(StatusCodes.Status200OK)]
    public async Task<CouponPage> List([FromQuery] CouponQuery query, CancellationToken cancellationToken) =>
        await coupons.ListAsync(query, cancellationToken);

    [HttpGet("{couponId:int}", Name = "adminGetCoupon")]
    [ProducesResponseType<Coupon>(StatusCodes.Status200OK)]
    public async Task<ActionResult<Coupon>> Get(int couponId, CancellationToken cancellationToken) =>
        this.Respond(await coupons.GetAsync(couponId, cancellationToken));

    [HttpPost(Name = "adminCreateCoupon")]
    [ProducesResponseType<Coupon>(StatusCodes.Status201Created)]
    public async Task<ActionResult<Coupon>> Create(CouponInput input, CancellationToken cancellationToken) =>
        this.RespondCreated(await coupons.CreateAsync(input, cancellationToken));

    [HttpPut("{couponId:int}", Name = "adminUpdateCoupon")]
    [ProducesResponseType<Coupon>(StatusCodes.Status200OK)]
    public async Task<ActionResult<Coupon>> Update(int couponId, CouponInput input, CancellationToken cancellationToken) =>
        this.Respond(await coupons.UpdateAsync(couponId, input, cancellationToken));
}
