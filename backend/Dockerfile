FROM python:3.11-slim

WORKDIR /app

# Requirements first: the pip layer stays cached as long as they don't
# change. (E03: it used to be `COPY . .` followed by `COPY app/ .`, which copied
# the whole backend — tests, requirements — into /app twice.)
COPY requirements.txt requirements-dev.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Test dependencies (pytest, httpx). Enabled in docker-compose.yml
# (build arg INSTALL_DEV=true); disabled by default for production images.
ARG INSTALL_DEV=false
RUN if [ "$INSTALL_DEV" = "true" ]; then pip install --no-cache-dir -r requirements-dev.txt; fi

COPY app/ .

EXPOSE 8000

# X03: applies pending Alembic migrations before starting the API.
# In development it uses --reload; the production profile (docker-compose.prod.yml)
# overrides it with UVICORN_RELOAD=false and more workers.
ENV UVICORN_RELOAD=true \
    UVICORN_WORKERS=1
CMD ["sh", "-c", "alembic upgrade head && if [ \"$UVICORN_RELOAD\" = \"true\" ]; then exec uvicorn main:app --host 0.0.0.0 --port 8000 --reload; else exec uvicorn main:app --host 0.0.0.0 --port 8000 --workers \"$UVICORN_WORKERS\" --proxy-headers; fi"]
