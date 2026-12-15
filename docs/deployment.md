# Publication and deployment guide

No remote service is required for the local demonstration. These are instructions for the owner to use when ready. The hosting configuration has not been deployed.

## Publish to GitHub

Run the checks and review every staged file, particularly screenshots and configuration. Keep real credentials, generated files and Code0 evidence containing private information out of Git. The repository is already initialized. Create an empty private repository in your own account if the assessment permits sharing.

```sh
npm test
npm run lint
npm run build
git status --short --ignored
git add .gitignore .env.example .prettierrc .prettierignore eslint.config.js package.json package-lock.json README.md vercel.json client server scripts shared docs
git diff --cached --stat
git diff --cached
git commit -m "Build IncidentPulse monitoring and incident management"
git remote -v
# Only if no origin exists, replace YOUR_REMOTE_URL with your repository
git remote add origin YOUR_REMOTE_URL
git push -u origin main
```

## Production topology

Use sibling HTTPS origins under a domain you control. For example, the frontend could be `https://app.example.org` and the API `https://api.example.org/api`. These are illustrations. The API cookie is host-only, HTTP-only, Secure in production, SameSite=Lax and scoped to /api. The two origins are different but belong to the same site. An unrelated pair of default provider domains may lose cookies. If custom domains are unavailable, configure a verified same-origin /api reverse proxy before the SPA fallback and check that it preserves Origin, Cookie and Set-Cookie.

1. **MongoDB Atlas.** Create an application database and a dedicated user with access to that database, indexes and required collection operations. Restrict network access to the backend egress addresses. Set MONGODB_URI with the database name. Check the [Atlas connection prerequisites](https://www.mongodb.com/docs/atlas/connect-to-cluster/). Verify transaction support. A change to an existing retention index requires collMod permission.
2. **Railway or an always-running Node service.** Use the repository root and Node 22.13+ with npm. Install with `npm ci` and start with `npm start`. Keep one replica running, disable sleeping and prevent simultaneous old and new schedulers during releases. Bind the provider-supplied PORT and use /api/health as the health path. Configure [public networking](https://docs.railway.com/networking/public-networking) and HTTPS.
3. **Backend variables.** Set NODE_ENV=production, MONGODB_URI, a fresh JWT_SECRET, JWT_EXPIRES_IN, CLIENT_URL equal to the precise frontend origin, MONITOR_ALLOWED_HOSTS and HEALTH_CHECK_RETENTION_DAYS. Enter SMTP settings only on the backend. Configure TRUST_PROXY_HOPS only after confirming the proxy chain and that the service cannot also be reached by a shorter untrusted path. Review [Express proxy configuration](https://expressjs.com/en/guide/behind-proxies.html). Check the provider permits outbound SMTP before enabling alerts.
4. **Vercel.** Import the whole repository with the root directory unchanged so shared validation is available. Set only VITE_API_URL to the full HTTPS API base with /api. Build with `npm run build` and serve client/dist. Root vercel.json includes [Vite SPA routing](https://vercel.com/docs/frameworks/frontend/vite) so deep links load React. Rebuild after changing the public API base.
5. **Acceptance.** Validate health over HTTPS, exact CORS origin, cookie flags, registration, a direct refresh on /monitors and login after logout. Check one authorized endpoint. Close the browser for two intervals and verify the persisted history after returning. Test failure and recovery on a dedicated service you control. Confirm both delivery records and actual inbox receipt. Verify isolation with a second account. Check service and database logs without printing secrets.

Back up the database before reducing retention. Restrict access for the assessment. Deployments, billing, external SMTP delivery and custom domains require the owner's own configuration.
