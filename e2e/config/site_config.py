"""Configuration of the site under test: config/site.yaml, checked when the run starts.

An unknown field (a typo), a missing field or a wrong value stops the run at once, with the file and field
named, instead of failing later in the first test that uses the value."""

from pydantic import BaseModel, ConfigDict, Field, model_validator


class _StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class Environment(_StrictModel):
    """One place where the site runs, e.g. the local build or the published site."""

    url: str = Field(pattern=r"^https?://[^\s/]+/$", description="address of the site, ending with '/'")
    serve_build: bool = Field(
        default=False,
        description="serve the built site (dist/) with 'vite preview' when nothing answers at the address yet",
    )


class SiteConfig(_StrictModel):
    environments: dict[str, Environment] = Field(description="environment name -> environment")
    devices: dict[str, str] = Field(description="device name in test ids and in the report -> Playwright device descriptor")
    cross_browser_devices: dict[str, str] = Field(
        default_factory=dict,
        description="devices in the other browser engines, for the tests marked cross_browser (name -> descriptor)",
    )

    @model_validator(mode="after")
    def _check_names(self) -> "SiteConfig":
        if "local" not in self.environments:
            raise ValueError("'environments' needs 'local': the default environment of a run")
        if not self.devices:
            raise ValueError("'devices' needs at least one device")
        if "desktop" not in self.devices:
            raise ValueError("'devices' needs 'desktop': tests marked desktop_only run there")
        if shared := set(self.devices) & set(self.cross_browser_devices):
            raise ValueError(f"Device names in both 'devices' and 'cross_browser_devices': {sorted(shared)}")
        return self


class WebVitalsBudget(_StrictModel):
    """Core Web Vitals of a page, at most ("good" by Google's thresholds)."""

    lcp_ms: int = Field(gt=0, description="Largest Contentful Paint: when the main content is shown (ms)")
    cls: float = Field(ge=0, description="Cumulative Layout Shift: how much the layout jumps while loading")


class PageWeightBudget(_StrictModel):
    """What a page may load, at most, after scrolling through it (uncompressed sizes in KB)."""

    total_kb: int = Field(gt=0)
    script_kb: int = Field(gt=0)
    requests: int = Field(gt=0)


class PerformanceBudgets(_StrictModel):
    web_vitals: WebVitalsBudget
    page_weight: dict[str, PageWeightBudget] = Field(description="page id (test_data/site.json, pages) -> budget")
