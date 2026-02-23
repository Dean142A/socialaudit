/**
 * PM2 ecosystem file for audit.deaostudios.cloud
 * From project root: pm2 start ecosystem.config.js
 *
 * Prerequisites:
 * - Backend: npm run build in backend/
 * - Frontend: npm run build in frontend/ with NEXT_PUBLIC_API_URL set
 */

module.exports = {
  apps: [
    {
      name: 'backend',
      cwd: './backend',
      script: 'dist/main.js',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
      },
      env_file: './backend/.env',
      error_file: './logs/backend-err.log',
      out_file: './logs/backend-out.log',
      merge_logs: true,
    },
    {
      name: 'frontend',
      cwd: './frontend',
      script: 'node_modules/next/dist/bin/next',
      args: 'start',
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      error_file: './logs/frontend-err.log',
      out_file: './logs/frontend-out.log',
      merge_logs: true,
    },
  ],
};
