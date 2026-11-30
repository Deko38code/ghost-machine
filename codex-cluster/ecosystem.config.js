module.exports = { apps: [{
  name: 'codex-responder',
  script: '/home/ghost/codex-cluster/responder.js',
  cwd: '/home/ghost/codex-cluster',
  env: { RESPONDER_PORT: '8610', RESPONDER_BIND: '0.0.0.0', BOX_ID: 'dell', AUTH_BROKER: '1' },
  autorestart: true, max_restarts: 100, restart_delay: 3000, max_memory_restart: '200M',
}]};
