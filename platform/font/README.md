# Fonts — طلای تبریزی

فونت‌های وب پروژه در این پوشه قرار می‌گیرند.

## دانلود خودکار

```powershell
# Windows
.\platform\scripts\download-fonts.ps1
```

```bash
# Linux / macOS
chmod +x platform/scripts/download-fonts.sh
./platform/scripts/download-fonts.sh
```

## فایل‌ها

| فایل | کاربرد |
|------|--------|
| `YekanBakhFaNum-*.woff2` | فونت فارسی (۸ وزن) |
| `material-symbols-v39-latin-regular.woff2` | آیکون‌های Material Symbols |

## مسیر سرو

- **React (dev):** `vite.config.ts` → `/font/*` از `platform/font/`
- **Production (Docker):** `platform/Dockerfile` → `COPY platform/font`
- **HTML استاتیک:** `./font/` نسبت به ریشه `platform/`

## مجوز

- **Material Symbols** — Apache 2.0 (Google)
- **Yekan Bakh** — فونت تجاری؛ برای production رسمی از [fontiran.com](https://fontiran.com/fonts/yekan-bakh) لایسنس بگیرید. فایل‌های دانلودشده برای توسعه/استقرار پروژه شماست.
