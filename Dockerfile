FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd -u 10001 -m aula && mkdir /data && chown aula /data
COPY web web
COPY examples/demo.json examples/demo.json
COPY server.py wsgi.py ./
USER aula
ENV DATA_DIR=/data
EXPOSE 8000
CMD ["gunicorn","--bind","0.0.0.0:8000","--workers","1","--threads","8","--timeout","90","wsgi:application"]
