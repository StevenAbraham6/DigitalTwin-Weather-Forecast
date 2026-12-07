"""Verify the snapshot downloader's CDS credentials without submitting a job."""

from cdsapi.api import get_url_key_verify
from ecmwf.datastores import Client
from requests import HTTPError, RequestException


def check_token() -> str:
    try:
        url, key, verify = get_url_key_verify(None, None, None)
    except Exception as error:
        if str(error).startswith("Missing/incomplete configuration file"):
            return "missing"
        return "unverified"

    if not url.strip() or not key.strip():
        return "missing"

    try:
        Client(url=url, key=key, verify=verify, progress=False, timeout=5,
               maximum_tries=1).check_authentication()
    except HTTPError as error:
        if error.response is not None and error.response.status_code in (401, 403):
            return "rejected"
        return "unverified"
    except RequestException:
        return "unverified"

    return "valid"


if __name__ == "__main__":
    print(check_token())
