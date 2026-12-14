# AZH — учёт шарфов Jacquemus

Веб-сервис: продажи, склад, закупки, расходы, окупаемость и отчёты Excel.
Открывается в браузере на компьютере и телефоне, данные хранятся в **Supabase**.
Фронтенд и сервер работают в **одном Docker-контейнере**.

---

## Как это работает

- Вход по email и паролю. Аккаунты создаёт администратор, сама регистрация на сайте закрыта.
- Каждое изменение сохраняется сразу, никаких кнопок «Сохранить» и «замков».
- Если партнёр что-то добавил, у вас это появится в течение 30 секунд или сразу при переключении на вкладку.
- **История** показывает, кто, когда и что добавил, изменил или удалил.
- На телефоне снизу меню, формы открываются шторкой. Сайт можно добавить на главный экран как приложение (подсказка в «Настройках»).
- **Excel**: «Отчёт Excel» скачивает книгу (Сводка, Продажи, Склад, Закупки, Расходы, Каналы, По месяцам). «Импорт из Excel» принимает шаблон или ранее скачанный отчёт: строки с ID обновляют записи, без ID добавляются новые, перед записью показывается предпросмотр.

---

## 1. Supabase

1. Создайте проект на <https://supabase.com> (регион — ближайший, например Frankfurt).
2. **SQL Editor → New query**: вставьте весь файл [`supabase/schema.sql`](supabase/schema.sql) и нажмите **Run**.
   Он создаст таблицы, закроет их от прямого доступа (RLS) и запишет «Партию №1» и цены по умолчанию.
3. **Authentication → Sign In / Providers**: выключите **Allow new users to sign up**, чтобы никто посторонний не мог зарегистрироваться.
4. **Authentication → Users → Add user → Create new user**: создайте аккаунт себе и партнёру (email и пароль, отметьте **Auto Confirm User**).
   Имя, которое видят в истории, каждый меняет сам в «Настройках».
5. **Project Settings → API**: скопируйте **Project URL**, ключ **anon public** и ключ **service_role**.

> Ключ `service_role` даёт полный доступ к базе. Он хранится только в `.env` на сервере и никогда не попадает в браузер.

## 2. Перенос данных из GitHub (один раз)

Если раньше пользовались десктопной версией с GitHub:

```bash
git clone https://github.com/<владелец>/jacquemus-data ../jacquemus-data
cp .env.example .env    # заполнить ключи Supabase
npm install
npm run migrate -- ../jacquemus-data
```

Партии, продажи, расходы и цены переедут с теми же ID, авторами и порядком. Повторный запуск не создаёт дублей.

## 3. Запуск на сервере (Docker)

Нужен сервер с Docker (например, VPS на Ubuntu).

```bash
git clone https://github.com/ainiddin/AZH.git azh && cd azh
cp .env.example .env
nano .env                              # SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
docker compose up -d --build
```

Сайт откроется на `http://<ip-сервера>:8080`.

### HTTPS с доменом (рекомендуется)

Чтобы на телефоне не было предупреждений и сайт можно было поставить на главный экран:

1. Направьте домен (A-запись) на IP сервера.
2. В `.env` укажите `DOMAIN=azh.example.kz`.
3. Запустите с Caddy, он сам получит и будет продлевать сертификат Let's Encrypt:

```bash
docker compose --profile https up -d --build
```

### Обновление

```bash
git pull && docker compose --profile https up -d --build
```

(без домена — та же команда без `--profile https`)

### Резервные копии

Автоматические копии базы Supabase делает на платных тарифах (**Database → Backups**).
На бесплатном тарифе регулярно скачивайте «Отчёт Excel»: в нём все записи с ID, и из него же данные восстанавливаются импортом.

---

## Для разработчика

Нужен Node.js 22+.

```bash
npm install
cp .env.example .env   # ключи Supabase (можно отдельный тестовый проект)
npm run dev            # сервер :8080 + Vite :5173 (открывать http://localhost:5173)
npm test               # расчёты и Excel
npm run typecheck
npm run build && npm start   # продакшен-сборка локально
```

### Структура

```
src/shared/     общая логика: расчёты (calc), схемы, Excel-колонки и план импорта; покрыта тестами
src/server/     Hono: API, проверка входа (токен Supabase), работа с базой, Excel (ExcelJS/SheetJS)
src/web/        React + Tailwind: экраны, адаптивная вёрстка
supabase/       схема базы
scripts/        перенос данных из GitHub
tests/          vitest
```

### API

Все запросы, кроме `/api/health` и `/api/public-config`, требуют заголовок `Authorization: Bearer <токен Supabase>`.

| Метод | Путь | Что делает |
| --- | --- | --- |
| GET | `/api/data` | все данные (партии, продажи, расходы, цены) |
| PUT / DELETE | `/api/{sales,expenses,purchases}/:id` | добавить или изменить / удалить запись; ответ — свежие данные |
| PUT | `/api/config` | цены |
| POST | `/api/import` | записи из Excel после предпросмотра |
| GET | `/api/activity` | журнал изменений |
| GET | `/api/excel/report`, `/api/excel/template` | скачать отчёт или шаблон |
| POST | `/api/excel/parse?name=файл.xlsx` | прочитать загруженный файл |
| GET / PUT | `/api/me` | профиль: имя |
