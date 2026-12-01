'use strict'

// Minimal zero-dependency static file server for the workbench page.
const http = require('http')
const fs = require('fs')
const path = require('path')

const packageRoot = path.join(__dirname, '..')
const publicRoot = path.join(packageRoot, 'public')
const port = Number(process.env.PORT) || 8080

// The browser entry imports "../src/*.mjs", which resolves to "/src/*";
// serve those from the package's src directory instead of copying files in.
const aliases = new Map([
  ['/src', path.join(packageRoot, 'src')]
])

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
}

const resolveWithin = (base, relative) => {
  const target = path.normalize(path.join(base, relative))
  return target.startsWith(base) ? target : null
}

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(req.url.split('?')[0])

  let root = publicRoot
  let relative = urlPath === '/' ? 'index.html' : urlPath
  for (const [prefix, aliasRoot] of aliases) {
    if (urlPath === prefix || urlPath.startsWith(prefix + '/')) {
      root = aliasRoot
      relative = urlPath.slice(prefix.length + 1)
      break
    }
  }

  const filePath = resolveWithin(root, relative)
  if (!filePath) {
    res.writeHead(403)
    res.end('forbidden')
    return
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404)
      res.end('not found')
      return
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(filePath)] || 'application/octet-stream' })
    res.end(data)
  })
})

server.listen(port, () => {
  console.log(`mesh-pack-lab workbench: http://localhost:${port}/`)
})
