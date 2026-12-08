// Assinatura ad-hoc do app do Mac (de graça, sem conta de desenvolvedor da Apple).
// Sem nenhuma assinatura, o macOS num Mac com chip Apple diz que o app "está danificado"; com a ad-hoc, ele abre
// pelo "Abrir Mesmo Assim" em Ajustes do Sistema → Privacidade e Segurança.
// Roda depois de cada empacotamento (x64, arm64 e o universal que junta os dois); o que vale é o universal.
const { execFileSync } = require('child_process');
const path = require('path');

exports.default = async function adhocSign(context) {
  if (context.electronPlatformName !== 'darwin') return;
  const app = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  console.log(`  • ad-hoc signing  app=${app}`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
  execFileSync('codesign', ['--verify', '--deep', '--strict', '--verbose=2', app], { stdio: 'inherit' });
};
