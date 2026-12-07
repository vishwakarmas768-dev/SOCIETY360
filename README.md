# Society 360°

Society Management as a Service — one society, one partner, complete management, total transparency.

## Super Admin application

The first development milestone is the Super Admin interface.

### Planned stack
- Next.js (App Router) + TypeScript
- React
- Supabase (PostgreSQL and Auth; integration to follow)
- Vercel deployment (after review and approval)

### Development principles
- Society 360° is an independent project. Do not reuse Vermi Veda infrastructure.
- Use role-based access control and least privilege.
- Keep society funds in society-controlled bank accounts.
- Require configured approvals for financial actions.
- Record important actions in an audit log.
- Never commit secrets or service-role keys.

### Current milestone
Build the responsive Premium Corporate Super Admin dashboard using white, navy blue and teal. Initial dashboard metrics are demonstration placeholders until connected to live data.

## Local development

```bash
npm install
npm run dev
```
