// Read-only syntax hints for coverage.py. Never import app code or execute the prototype.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const normalize = text => text.replace(/\s+/gu, ' ').trim();
const locations = {};
for (const path of JSON.parse(readFileSync(0, 'utf8'))) {
  const bytes = readFileSync(path);
  const file = ts.createSourceFile(path, bytes.toString('utf8'), ts.ScriptTarget.Latest, true);
  if (file.parseDiagnostics.length) throw new Error(`Cannot parse ${path}`);
  const nodes = [];
  const position = node => {
    const {line, character} = file.getLineAndCharacterOfPosition(node.getStart(file));
    return `${line + 1}:${character + 1}`;
  };
  function visit(node) {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const start = node.openingElement ?? node;
      const attrs = start.attributes.properties.map(attr => normalize(attr.getText(file)));
      const body = node.children ? normalize(file.text.slice(start.end, node.closingElement.getStart(file))) : '';
      nodes.push({name: start.tagName.getText(file), attrs, body, at: position(node)});
    } else if (ts.isCallExpression(node)) {
      nodes.push({name: node.expression.getText(file), at: position(node),
        args: normalize(file.text.slice(node.arguments.pos, node.arguments.end))});
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  locations[path] = {sha256: createHash('sha256').update(bytes).digest('hex'), nodes};
}
process.stdout.write(JSON.stringify(locations));
