# Deploy Career Buddy to Render

## 1. Test locally
```bash
npm install
npm start
```

## 2. Push to GitHub
```bash
git init
git add .
git commit -m "Career Buddy deploy ready"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPO.git
git push -u origin main
```

## 3. Create a Render Web Service
- Log in to Render
- New > Web Service
- Connect your GitHub repo
- Use:
  - Build Command: `npm install`
  - Start Command: `npm start`

## 4. Environment
Render will provide `PORT` automatically.

## 5. Open your live URL
After deploy completes, Render gives you a public `onrender.com` URL.
