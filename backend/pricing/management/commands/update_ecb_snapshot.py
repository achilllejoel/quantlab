import json
from datetime import datetime
from time import monotonic

from django.core.management.base import BaseCommand, CommandError

from pricing.market_data import (
    ECB_TIME,
    READ_ERRORS,
    SNAPSHOT_PATH,
    MarketDataUnavailable,
    download,
    fetch_market_rates,
)


class Command(BaseCommand):
    help = "Read the ECB rates and save them as the backup copy."

    def _download(self, path, **params):
        self.stdout.write(f"Reading {path.split('/')[0]}...")
        self.stdout.flush()
        started = monotonic()
        text = download(path, **params)
        self.stdout.write(f"  done in {monotonic() - started:.0f} s")
        return text

    def handle(self, *args, **options):
        self.stdout.write(
            "The ECB can be slow: this may take several minutes."
        )
        try:
            data = fetch_market_rates(
                datetime.now(ECB_TIME).date(), get=self._download
            )
        except (*READ_ERRORS, MarketDataUnavailable) as exc:
            raise CommandError(f"The ECB could not be read: {exc}")

        SNAPSHOT_PATH.write_text(
            json.dumps(data, indent=2) + "\n", encoding="utf-8"
        )

        curve = data["curves"]["latest"]
        self.stdout.write(f"ECB curve of {curve['date']}")
        for point in curve["points"]:
            self.stdout.write(
                f"  {point['maturity']:>5g} years  {point['rate']:.3%}"
            )
        for name, rate in data["policy_rates"].items():
            text = f"{rate['rate']:.3%} ({rate['date']})" if rate else "missing"
            self.stdout.write(f"  {name}: {text}")
        self.stdout.write(self.style.SUCCESS(f"Saved to {SNAPSHOT_PATH}"))
