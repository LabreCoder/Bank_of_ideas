"""Validation pieces shared by the schemas (B01/B02)."""
from pydantic import ConfigDict

from i18n import tr


# Base config for input schemas: strips leading/trailing whitespace from every string,
# so that "   " becomes "" and is rejected by min_length=1.
INPUT_CONFIG = ConfigDict(str_strip_whitespace=True)

# Config for response schemas built from ORM objects.
ORM_CONFIG = ConfigDict(from_attributes=True)


def reject_null(value, info):
    """
    For optional fields in updates that are NOT NULL in the database.

    The field may be omitted (it stays out of model_fields_set and the service
    doesn't touch it), but an explicit `null` is refused with 422 — before, it passed
    validation and blew up in the database (500). Field validators only run
    when the value is sent, so `None` here is always an explicit null.
    """
    if value is None:
        # Translated when raised: the body is validated inside the request, in its language.
        raise ValueError(tr("{field} cannot be null", field=info.field_name))
    return value
