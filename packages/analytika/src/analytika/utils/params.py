from typing import Any

from analytika.errors import MetricaParamError


def param(params: dict[str, Any], key: str) -> str | None:
    value = params.get(key)
    if value is None:
        return None
    if not isinstance(value, str):
        raise MetricaParamError(f"parámetro '{key}' repetido")
    value = value.strip()
    return value or None


def param_list(params: dict[str, Any], key: str, max_values: int | None = None) -> list[str]:
    """Comma-separated values of a `multiple` param, deduplicated in order; [] when absent."""
    value = param(params, key)
    if value is None:
        return []
    values = list(dict.fromkeys(v.strip() for v in value.split(",") if v.strip()))
    if max_values is not None and len(values) > max_values:
        raise MetricaParamError(f"'{key}' acepta hasta {max_values} valores")
    return values


def require_param(params: dict[str, Any], key: str) -> str:
    value = param(params, key)
    if value is None:
        raise MetricaParamError(f"falta el parámetro '{key}'")
    return value


def param_entero(params: dict[str, Any], key: str, default: int, lo: int, hi: int) -> int:
    """An integer between lo and hi, both included."""
    value = param(params, key)
    if value is None:
        return default
    if not value.isdecimal() or not lo <= int(value) <= hi:
        raise MetricaParamError(f"'{key}' debe ser un entero entre {lo} y {hi}: {value}")
    return int(value)
