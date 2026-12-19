# Código nativo da APK (Capacitor)

Cópia do código Android próprio da APK do FutCEO, para não se perder: a actividade principal, o serviço que mantém a
simulação viva com o ecrã desligado e a ponte com a página. O projecto Android completo gera-se com o Capacitor
(`npx cap add android`) e estes ficheiros substituem os gerados:

- `java/pt/futceo/jogo/*.java` → `android/app/src/main/java/pt/futceo/jogo/`
- `AndroidManifest.xml` → `android/app/src/main/AndroidManifest.xml`
- `capacitor.config.json` → raiz do projecto Capacitor

A chave de assinatura e as palavras-passe NÃO estão aqui (nunca vão para o repositório). Sem a mesma chave, uma versão
nova não instala por cima da que está no telemóvel.
