// Assinatura ad-hoc do app do Mac (de graça, sem conta de desenvolvedor da Apple).
// Sem nenhuma assinatura, o macOS num Mac com chip Apple diz que o app "está danificado"; com a ad-hoc, ele abre
// pelo "Abrir Mesmo Assim" em Ajustes do Sistema → Privacidade e Segurança.
// Assina só o app final: as partes x64 e arm64 (pastas *-temp) não podem ser assinadas antes de virar o universal.
// Ligado no afterPack e no afterSign, para pegar o universal em qualquer um dos dois (o --force deixa repetir).
const { execFileSync } = require('child_process');
const path = require('path');

exports.default = async function adhocSign(context) {
  if (context.electronPlatformName !== 'darwin') return;
  if (/-temp$/.test(context.appOutDir)) return;
  const app = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  console.log(`  • ad-hoc signing  app=${app}`);
  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' });
  execFileSync('codesign', ['--verify', '--deep', '--strict', '--verbose=2', app], { stdio: 'inherit' });
};
