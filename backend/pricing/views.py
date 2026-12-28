from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .black_scholes import BlackScholesParams, black_scholes
from .serializers import BlackScholesSerializer

from .sensitivities import black_scholes_sensitivities
from .serializers import BlackScholesSensitivitySerializer

from .bonds import (
    BondParams,
    bond_cash_flow_table,
    bond_curve_shifts,
    price_bond,
)
from .curves import ZeroCurve
from .serializers import BondSerializer

from .serializers import SwapSerializer
from .swaps import (
    SwapParams,
    fixed_leg,
    floating_leg,
    price_swap,
    swap_curve_shifts,
)

from .exposure import swap_exposure
from .serializers import SwapExposureSerializer

from .cva import CreditParams, swap_cva
from .serializers import SwapCvaSerializer

from .mortgage import MortgageParams, price_mortgage
from .serializers import MortgageSerializer

from .buy_vs_rent import BuyVsRentParams, compare_buy_and_rent
from .serializers import BuyVsRentSerializer

from .market_data import MarketDataUnavailable, market_rates


@api_view(["POST"])
def black_scholes_view(request):
    serializer = BlackScholesSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    data = serializer.validated_data

    params = BlackScholesParams(
        spot=data["spot"],
        strike=data["strike"],
        maturity=data["maturity"],
        rate=data["rate"],
        volatility=data["volatility"],
        dividend=data["dividend"],
    )

    try:
        result = black_scholes(
            params, option_type=data["option_type"]
        )
    except (ValueError, OverflowError, ZeroDivisionError) as exc:
        return Response(
            {"error": str(exc)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return Response({
        "model": "Black-Scholes-Merton",
        "option_type": data["option_type"],
        "results": result,
    })


@api_view(["POST"])
def black_scholes_sensitivities_view(request):
    serializer = BlackScholesSensitivitySerializer(
        data=request.data
    )
    serializer.is_valid(raise_exception=True)

    data = serializer.validated_data

    params = BlackScholesParams(
        spot=data["spot"],
        strike=data["strike"],
        maturity=data["maturity"],
        rate=data["rate"],
        volatility=data["volatility"],
        dividend=data["dividend"],
    )

    try:
        series = black_scholes_sensitivities(
            params=params,
            option_type=data["option_type"],
            variable=data["variable"],
            minimum=data["minimum"],
            maximum=data["maximum"],
            points=data["points"],
        )
    except (ValueError, OverflowError, ZeroDivisionError) as exc:
        return Response(
            {"error": str(exc)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return Response({
        "model": "Black-Scholes-Merton",
        "option_type": data["option_type"],
        "variable": data["variable"],
        "series": series,
    })


@api_view(["POST"])
def bond_view(request):
    serializer = BondSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    data = serializer.validated_data

    params = BondParams(
        face_value=data["face_value"],
        coupon_rate=data["coupon_rate"],
        maturity=data["maturity"],
        frequency=data["frequency"],
    )

    try:
        curve = ZeroCurve.from_points(
            (p["maturity"], p["rate"]) for p in data["curve"]
        )
        payload = {
            "model": "Discounted cash flows",
            "results": price_bond(params, curve),
            "cash_flows": bond_cash_flow_table(params, curve),
            "curve_shifts": bond_curve_shifts(params, curve),
        }
    except (ValueError, OverflowError, ZeroDivisionError) as exc:
        return Response(
            {"error": str(exc)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return Response(payload)


@api_view(["POST"])
def swap_view(request):
    serializer = SwapSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    data = serializer.validated_data

    params = SwapParams(
        notional=data["notional"],
        fixed_rate=data["fixed_rate"],
        maturity=data["maturity"],
        fixed_frequency=data["fixed_frequency"],
        floating_frequency=data["floating_frequency"],
        position=data["position"],
    )

    try:
        curve = ZeroCurve.from_points(
            (p["maturity"], p["rate"]) for p in data["curve"]
        )
        payload = {
            "model": "Single-curve discounted cash flows",
            "position": data["position"],
            "results": price_swap(params, curve),
            "fixed_leg": fixed_leg(params, curve),
            "floating_leg": floating_leg(params, curve),
            "curve_shifts": swap_curve_shifts(params, curve),
        }
    except (ValueError, OverflowError, ZeroDivisionError) as exc:
        return Response(
            {"error": str(exc)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return Response(payload)


@api_view(["POST"])
def swap_exposure_view(request):
    serializer = SwapExposureSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    data = serializer.validated_data

    params = SwapParams(
        notional=data["notional"],
        fixed_rate=data["fixed_rate"],
        maturity=data["maturity"],
        fixed_frequency=data["fixed_frequency"],
        floating_frequency=data["floating_frequency"],
        position=data["position"],
    )

    try:
        curve = ZeroCurve.from_points(
            (p["maturity"], p["rate"]) for p in data["curve"]
        )
        exposure = swap_exposure(
            params,
            curve,
            volatility=data["volatility"],
            mean_reversion=data["mean_reversion"],
            confidence=data["confidence"],
            paths=data["paths"],
        )
    except (ValueError, OverflowError, ZeroDivisionError) as exc:
        return Response(
            {"error": str(exc)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return Response({
        "model": "Hull-White one-factor Monte Carlo",
        "confidence": data["confidence"],
        "paths": data["paths"],
        **exposure,
    })


@api_view(["POST"])
def swap_cva_view(request):
    serializer = SwapCvaSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    data = serializer.validated_data

    params = SwapParams(
        notional=data["notional"],
        fixed_rate=data["fixed_rate"],
        maturity=data["maturity"],
        fixed_frequency=data["fixed_frequency"],
        floating_frequency=data["floating_frequency"],
        position=data["position"],
    )

    try:
        curve = ZeroCurve.from_points(
            (p["maturity"], p["rate"]) for p in data["curve"]
        )
        payload = swap_cva(
            params,
            curve,
            counterparty=CreditParams(
                data["counterparty_spread"],
                data["counterparty_recovery"],
            ),
            own=CreditParams(data["own_spread"], data["own_recovery"]),
            volatility=data["volatility"],
            mean_reversion=data["mean_reversion"],
            paths=data["paths"],
        )
    except (ValueError, OverflowError, ZeroDivisionError) as exc:
        return Response(
            {"error": str(exc)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return Response({
        "model": "Hull-White one-factor Monte Carlo",
        "paths": data["paths"],
        **payload,
    })


@api_view(["POST"])
def mortgage_view(request):
    serializer = MortgageSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    try:
        payload = price_mortgage(
            MortgageParams(**serializer.validated_data)
        )
    except (ValueError, OverflowError, ZeroDivisionError) as exc:
        return Response(
            {"error": str(exc)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return Response({
        "model": "Fixed-rate monthly amortisation",
        **payload,
    })


@api_view(["POST"])
def buy_vs_rent_view(request):
    serializer = BuyVsRentSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    data = dict(serializer.validated_data)
    mortgage = MortgageParams(**{
        name: data.pop(name)
        for name in (
            "property_price",
            "down_payment",
            "annual_rate",
            "term_months",
            "extra_payment",
        )
    })

    try:
        payload = compare_buy_and_rent(
            BuyVsRentParams(mortgage=mortgage, **data)
        )
    except (ValueError, OverflowError, ZeroDivisionError) as exc:
        return Response(
            {"error": str(exc)},
            status=status.HTTP_400_BAD_REQUEST,
        )

    return Response({
        "model": "Equal spending, difference invested",
        **payload,
    })


@api_view(["GET"])
def market_rates_view(request):
    try:
        return Response(market_rates.get())
    except MarketDataUnavailable as exc:
        return Response(
            {"error": str(exc)},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
