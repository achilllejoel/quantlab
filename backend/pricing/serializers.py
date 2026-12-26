from rest_framework import serializers


class BlackScholesSerializer(serializers.Serializer):
    spot = serializers.FloatField(min_value=0.000001)
    strike = serializers.FloatField(min_value=0.000001)
    maturity = serializers.FloatField(min_value=0.000001)
    rate = serializers.FloatField()
    volatility = serializers.FloatField(
        min_value=0.000001, max_value=5.0
    )
    dividend = serializers.FloatField(default=0.0)
    option_type = serializers.ChoiceField(
        choices=["call", "put"], default="call"
    )

    def validate(self, attrs):
        from math import isfinite

        for key, value in attrs.items():
            if isinstance(value, (int, float)) and not isfinite(value):
                raise serializers.ValidationError({
                    key: "Must be a finite number."
                })
        return attrs



class BlackScholesSensitivitySerializer(BlackScholesSerializer):
    variable = serializers.ChoiceField(
        choices=["spot", "volatility", "maturity"],
        default="spot",
    )

    minimum = serializers.FloatField()
    maximum = serializers.FloatField()

    points = serializers.IntegerField(
        min_value=2,
        max_value=201,
        default=51,
    )

    def validate(self, attrs):
        attrs = super().validate(attrs)

        if attrs["minimum"] <= 0:
            raise serializers.ValidationError({
                "minimum": "Must be positive."
            })

        if attrs["maximum"] <= attrs["minimum"]:
            raise serializers.ValidationError({
                "maximum": "Must be greater than minimum."
            })

        return attrs

class FiniteFloatField(serializers.FloatField):
    def to_internal_value(self, data):
        from math import isfinite

        value = super().to_internal_value(data)
        if not isfinite(value):
            raise serializers.ValidationError("Must be a finite number.")
        return value


class CurvePointSerializer(serializers.Serializer):
    maturity = FiniteFloatField(min_value=0.001, max_value=100)
    rate = FiniteFloatField(min_value=-0.1, max_value=1.0)


class CurveInputSerializer(serializers.Serializer):
    curve = CurvePointSerializer(many=True)

    def validate_curve(self, points):
        if not 1 <= len(points) <= 30:
            raise serializers.ValidationError(
                "Provide between 1 and 30 curve points."
            )
        if len({p["maturity"] for p in points}) != len(points):
            raise serializers.ValidationError(
                "Each curve maturity can only appear once."
            )
        return points


class BondSerializer(CurveInputSerializer):
    face_value = FiniteFloatField(min_value=0.01, max_value=1e12)
    coupon_rate = FiniteFloatField(min_value=0, max_value=1.0)
    maturity = FiniteFloatField(min_value=0.01, max_value=100)
    frequency = serializers.ChoiceField(choices=[1, 2, 4], default=2)


class SwapSerializer(CurveInputSerializer):
    notional = FiniteFloatField(min_value=0.01, max_value=1e12)
    fixed_rate = FiniteFloatField(min_value=-0.1, max_value=1.0)
    maturity = FiniteFloatField(min_value=0.01, max_value=100)
    fixed_frequency = serializers.ChoiceField(
        choices=[1, 2, 4], default=1
    )
    floating_frequency = serializers.ChoiceField(
        choices=[1, 2, 4], default=2
    )
    position = serializers.ChoiceField(
        choices=["payer", "receiver"], default="payer"
    )


class SwapSimulationSerializer(SwapSerializer):
    maturity = FiniteFloatField(min_value=0.01, max_value=30)
    volatility = FiniteFloatField(
        min_value=0, max_value=0.05, default=0.01
    )
    mean_reversion = FiniteFloatField(
        min_value=0, max_value=1.0, default=0.03
    )
    paths = serializers.ChoiceField(
        choices=[1000, 5000, 10000], default=5000
    )


class SwapExposureSerializer(SwapSimulationSerializer):
    confidence = FiniteFloatField(
        min_value=0.5, max_value=0.999, default=0.95
    )


class SwapCvaSerializer(SwapSimulationSerializer):
    counterparty_spread = FiniteFloatField(min_value=0, max_value=0.5)
    counterparty_recovery = FiniteFloatField(
        min_value=0, max_value=0.95, default=0.4
    )
    own_spread = FiniteFloatField(min_value=0, max_value=0.5, default=0)
    own_recovery = FiniteFloatField(
        min_value=0, max_value=0.95, default=0.4
    )


class MortgageSerializer(serializers.Serializer):
    property_price = FiniteFloatField(min_value=1, max_value=1e12)
    down_payment = FiniteFloatField(min_value=0, default=0)
    annual_rate = FiniteFloatField(min_value=0, max_value=0.3)
    term_months = serializers.IntegerField(min_value=1, max_value=600)
    extra_payment = FiniteFloatField(
        min_value=0, max_value=1e12, default=0
    )

    def validate(self, attrs):
        if attrs["down_payment"] >= attrs["property_price"]:
            raise serializers.ValidationError({
                "down_payment": "Must be less than the property price."
            })
        return attrs


class BuyVsRentSerializer(MortgageSerializer):
    monthly_rent = FiniteFloatField(min_value=0, max_value=1e9)
    rent_growth = FiniteFloatField(min_value=-0.1, max_value=0.2)
    purchase_cost_rate = FiniteFloatField(min_value=0, max_value=0.5)
    owner_cost_rate = FiniteFloatField(min_value=0, max_value=0.2)
    price_growth = FiniteFloatField(min_value=-0.1, max_value=0.2)
    horizon_years = serializers.IntegerField(min_value=1, max_value=40)
    investment_return = FiniteFloatField(min_value=-0.1, max_value=0.2)
    fixed_rate_years = serializers.IntegerField(
        min_value=0, max_value=50, default=0
    )
    later_rate = FiniteFloatField(min_value=0, max_value=0.3, default=0)
    selling_cost_rate = FiniteFloatField(
        min_value=0, max_value=0.5, default=0
    )
    interest_tax_relief = FiniteFloatField(
        min_value=0, max_value=1, default=0
    )
    investment_tax = FiniteFloatField(min_value=0, max_value=1, default=0)
    renter_monthly_costs = FiniteFloatField(
        min_value=0, max_value=1e9, default=0
    )
    rental_deposit = FiniteFloatField(
        min_value=0, max_value=1e9, default=0
    )
    inflation = FiniteFloatField(min_value=0, max_value=0.2, default=0)
