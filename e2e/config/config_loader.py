"""Loading of the configuration files in config/. Tests and fixtures get addresses and devices only from here."""

from functools import cache
from pathlib import Path

import yaml
from pydantic import ValidationError

from config.site_config import Environment, PerformanceBudgets, SiteConfig

CONFIG_DIR = Path(__file__).parent


def load_test_config(path: Path = CONFIG_DIR / "browser_config.yaml") -> dict:
    """Browser settings of the run (headless, slow_mo)."""
    with path.open("r", encoding="utf-8") as file:
        return yaml.safe_load(file) or {}


@cache
def load_site_config(path: Path = CONFIG_DIR / "site.yaml") -> SiteConfig:
    """config/site.yaml checked by the SiteConfig model (environments and devices)."""
    with path.open("r", encoding="utf-8") as file:
        data = yaml.safe_load(file) or {}
    try:
        return SiteConfig(**data)
    except ValidationError as e:
        raise ValueError(f"Invalid site config {path}:\n{e}") from None


def load_environment(name: str) -> Environment:
    """The environment of the run by name (pytest --env <name>)."""
    environments = load_site_config().environments
    if name not in environments:
        raise ValueError(f"Unknown environment '{name}'. Known environments: {', '.join(environments)}")
    return environments[name]


def load_device_names() -> list[str]:
    """Names of the devices every browser test runs on, e.g. ['desktop', 'mobile']."""
    return list(load_site_config().devices)


def load_cross_browser_device_names(desktop_only: bool = False) -> list[str]:
    """Names of the devices in the other browser engines (tests marked cross_browser), e.g. ['iphone', 'firefox'];
    with desktop_only, only those whose descriptor is a desktop one ("Desktop ...")."""
    devices = load_site_config().cross_browser_devices
    return [name for name, descriptor in devices.items() if not desktop_only or descriptor.startswith("Desktop")]


def load_all_devices() -> dict[str, str]:
    """Every device of the run, name -> Playwright device descriptor: the main ones, then the other engines."""
    site = load_site_config()
    return {**site.devices, **site.cross_browser_devices}


@cache
def load_performance_budgets(path: Path = CONFIG_DIR / "performance.yaml") -> PerformanceBudgets:
    """config/performance.yaml checked by the PerformanceBudgets model."""
    with path.open("r", encoding="utf-8") as file:
        data = yaml.safe_load(file) or {}
    try:
        return PerformanceBudgets(**data)
    except ValidationError as e:
        raise ValueError(f"Invalid performance budgets {path}:\n{e}") from None
