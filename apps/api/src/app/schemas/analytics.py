from analytika import Param
from pydantic import BaseModel, ConfigDict


class MetricaInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    key: str
    name: str
    description: str
    params: list[Param]
