# Backend Quick Start

## 1) Environment setup

```bash
cp .env.example .env
```

## 2) Generate secure JWT secret

```bash
openssl rand -hex 32
```

Paste generated value in `.env`:

```env
JWT_SECRET=your_generated_secret_here
```

## 3) Install and run

```bash
npm install
npm start
```

API default URL: `http://localhost:5000`
