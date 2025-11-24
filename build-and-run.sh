#!/bin/bash

# Скрипт для сборки и запуска проекта в Docker

echo "🔨 Сборка Docker образов..."
docker-compose build

echo "🚀 Запуск контейнеров..."
docker-compose up -d

echo "✅ Проект запущен!"
echo ""
echo "📍 Сервисы:"
echo "  - Frontend: http://localhost:8080"
echo "  - Backend API: http://localhost:3000"
echo "  - PostgreSQL: localhost:5432"
echo ""
echo "📊 Просмотр логов: docker-compose logs -f"
echo "🛑 Остановка: docker-compose down"

