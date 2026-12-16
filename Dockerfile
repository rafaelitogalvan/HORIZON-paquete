FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY p1_modelo ./p1_modelo
COPY p3_dashboard ./p3_dashboard
COPY design-system ./design-system

ENV HORIZON_HOST=0.0.0.0
ENV PYTHONUNBUFFERED=1

EXPOSE 8765

CMD ["python", "p3_dashboard/backend/server.py"]
