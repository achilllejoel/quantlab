from django.urls import path

from .views import (
    black_scholes_view,
    black_scholes_sensitivities_view,
    bond_view,
    swap_view,
    swap_exposure_view,
    swap_cva_view,
    mortgage_view,
    buy_vs_rent_view,
)

urlpatterns = [
    path(
        "black-scholes/",
        black_scholes_view,
        name="black-scholes",
    ),
    path(
        "black-scholes/sensitivities/",
        black_scholes_sensitivities_view,
        name="black-scholes-sensitivities",
    ),
    path(
        "bonds/",
        bond_view,
        name="bonds",
    ),
    path(
        "swaps/",
        swap_view,
        name="swaps",
    ),
    path(
        "swaps/exposure/",
        swap_exposure_view,
        name="swap-exposure",
    ),
    path(
        "swaps/cva/",
        swap_cva_view,
        name="swap-cva",
    ),
    path(
        "mortgage/",
        mortgage_view,
        name="mortgage",
    ),
    path(
        "mortgage/buy-vs-rent/",
        buy_vs_rent_view,
        name="buy-vs-rent",
    ),
]
