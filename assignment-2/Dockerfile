# Optional: run the app on any Docker host (e.g. Render free web service)
FROM php:8.5-cli
WORKDIR /app
COPY . .
RUN mkdir -p data && chmod 777 data
ENV PORT=8000
EXPOSE 8000
CMD ["sh", "-c", "php -S 0.0.0.0:${PORT} -t public"]
