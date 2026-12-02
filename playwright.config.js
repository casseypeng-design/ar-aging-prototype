import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './tests/browser',
  use: { baseURL: 'http://127.0.0.1:5182', viewport: {width:1440,height:1040} },
  webServer: {command:'npm run dev -- --port 5182',url:'http://127.0.0.1:5182',reuseExistingServer:true},
});
