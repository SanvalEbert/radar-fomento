import type { Metadata } from "next";
import { PaginaPublica } from "@/components/PaginaPublica";

export const metadata: Metadata = { title: "Política de privacidade · Radar de Fomento" };

export default function Privacidade() {
  return (
    <PaginaPublica titulo="Política de privacidade" atualizada="17/12/2026">
      <p>
        O Radar de Fomento ajuda pesquisadores a acompanhar editais de fomento, organizar a base de competências da equipe e preparar
        propostas. Esta política explica quais dados tratamos, para quê e quais são os seus direitos, nos termos da Lei Geral de Proteção
        de Dados (Lei 13.709/2018).
      </p>

      <h2>1. Dados da sua conta</h2>
      <ul>
        <li><strong>Login com Google:</strong> recebemos do Google apenas seu nome, e-mail e foto de perfil. Não temos acesso à sua senha do Google, ao Gmail, ao Drive ou a outros serviços.</li>
        <li><strong>Cadastro com e-mail e senha:</strong> nome, e-mail e senha. A senha é guardada de forma cifrada pelo serviço de autenticação; ninguém da equipe tem acesso a ela.</li>
        <li><strong>Perfil:</strong> instituição (opcional) e as fontes de fomento que você escolhe acompanhar.</li>
        <li><strong>Uso:</strong> quantidade de editais lidos e minutas geradas por mês, para acompanhar o custo do serviço.</li>
      </ul>

      <h2>2. Dados que você envia</h2>
      <p>
        Currículos Lattes, planilhas de pesquisadores, editais e documentos de projeto que você importa ficam no seu espaço e são visíveis
        apenas para a sua conta. Ao importar dados de outras pessoas (por exemplo, currículos de colegas), você declara ter base legal para
        isso, como o consentimento delas ou o interesse legítimo da instituição em organizar suas propostas de fomento.
      </p>

      <h2>3. Para que usamos</h2>
      <ul>
        <li>Permitir o acesso à sua conta e manter seus dados separados dos de outras contas.</li>
        <li>Mostrar chamadas de fomento, calcular a aderência à sua base e gerar análises, listas de candidatos e minutas.</li>
        <li>Enviar avisos de prazo e de chamadas novas, quando esse envio estiver ativo.</li>
      </ul>
      <p>Não vendemos dados, não usamos seus dados para publicidade e não os compartilhamos com outras contas.</p>

      <h2>4. Serviços que processam os dados</h2>
      <ul>
        <li><strong>Supabase</strong> (banco de dados, arquivos e autenticação), com dados armazenados em São Paulo.</li>
        <li><strong>Vercel</strong> (hospedagem da aplicação).</li>
        <li><strong>Anthropic</strong> (modelo de linguagem Claude), que recebe o texto dos editais e documentos enviados para leitura e geração de minutas. Pelos termos comerciais da Anthropic, esse conteúdo não é usado para treinar modelos.</li>
        <li><strong>Google</strong> (login), quando você escolhe entrar com Google.</li>
      </ul>

      <h2>5. Seus direitos</h2>
      <p>
        Você pode pedir acesso, correção, portabilidade ou exclusão dos seus dados e da sua conta, e revogar o consentimento a qualquer
        momento. Ao excluir a conta, apagamos sua base, seus editais, documentos e minutas.
      </p>

      <h2>6. Segurança e retenção</h2>
      <p>
        O acesso é protegido por regras no banco de dados que limitam cada conta aos próprios registros, e a comunicação é cifrada (HTTPS).
        Mantemos os dados enquanto a conta existir ou até você pedir a exclusão.
      </p>

      <h2>7. Contato</h2>
      <p>Para exercer seus direitos ou tirar dúvidas: <a href="mailto:sanvalebert@gmail.com">sanvalebert@gmail.com</a>.</p>
    </PaginaPublica>
  );
}
