# Career Buddy (Deploy-ready)

This package is prepared for both local use and deployment to Render.

## Local run
```bash
npm install
npm start
```

Open `http://localhost:3000`.

## Deployment
Use the included `DEPLOY-TO-RENDER.md`, `render.yaml`, and `Dockerfile`.

## Notes
- The app listens on `process.env.PORT || 3000` and binds to `0.0.0.0` for cloud hosting.
- Data is stored in `data/db.json`. This is acceptable for demos and internal testing, but a database is recommended for long-term production use.
- The first registered account becomes admin.
