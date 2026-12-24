// Inventory syntax only. Never extract user content, values or JSX text.
const ts = require(process.cwd() + '/node_modules/typescript')
const fs = require('node:fs')
const files = JSON.parse(fs.readFileSync(0,'utf8'))
const result = {}, edges = {}, paths = new Set(files)
const posix = require('node:path').posix
for (const path of files) {
  const source = ts.createSourceFile(path,fs.readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true)
  if (source.parseDiagnostics.length) throw Error('Invalid TSX ' + path)
  const rows = []
  edges[path] = []
  for (const node of source.statements) {
    if (!ts.isImportDeclaration(node) || node.importClause?.isTypeOnly) continue
    const spec = node.moduleSpecifier.text
    const base = spec.startsWith('@/') ? 'apps/web/src/'+spec.slice(2) : posix.join(posix.dirname(path),spec)
    const target = [base+'.tsx',base+'/index.tsx'].find(x=>paths.has(x))
    if (target) edges[path].push(target)
  }
  function visit(n) {
    if (ts.isJsxSelfClosingElement(n)||ts.isJsxOpeningElement(n)) {
      const tag = n.tagName.getText(source)
      const attrs = n.attributes.properties.map(p=>p.name?.getText(source)).filter(Boolean)
      const events = attrs.filter(a=>/^on[A-Z]|^(href|action|formAction)$/.test(a))
      if (events.length || /^[A-Z]|^(a|button|input|select|option|textarea|form|dialog|table|section|article|nav|aside|details|summary|h[1-6])$/.test(tag)||attrs.includes('role')) {
        const pos = source.getLineAndCharacterOfPosition(n.getStart(source))
        rows.push([pos.line+1,pos.character+1,tag,...events].join(' '))
      }
    }
    ts.forEachChild(n,visit)
  }
  visit(source)
  if (rows.length) result[path]=rows
}
console.log(JSON.stringify({result,edges}))
