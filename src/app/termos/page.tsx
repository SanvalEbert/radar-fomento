import type { Metadata } from "next";
import { PaginaPublica } from "@/components/PaginaPublica";

export const metadata: Metadata = { title: "Termos de uso · Radar de Fomento" };

export default function Termos() {
  return (
    <PaginaPublica titulo="Termos de uso" atualizada="17/12/2026">
      <h2>1. O serviço</h2>
      <p>
        O Radar de Fomento coleta chamadas públicas de agências de fomento, ajuda a organizar a base de competências de uma equipe de
        pesquisa e gera análises e minutas de apoio à preparação de propostas. O uso é gratuito neste momento.
      </p>

      <h2>2. Sua conta</h2>
      <p>
        Você é responsável pelo acesso à sua conta e pelos dados que envia. Cada conta tem um espaço privado; o que você importa e gera não
        é visível para outras contas.
      </p>

      <h2>3. Conteúdo gerado</h2>
      <p>
        Leituras de edital, listas de candidatos e minutas são produzidas com apoio de inteligência artificial e servem como ponto de
        partida. Elas podem conter erros ou omissões. Confira sempre o texto oficial do edital, seus anexos e as regras da plataforma de
        submissão antes de enviar uma proposta. A decisão sobre o que submeter é da equipe proponente.
      </p>

      <h2>4. Dados de terceiros</h2>
      <p>
        Ao importar currículos ou dados de outras pessoas, você declara ter autorização ou base legal para isso e se compromete a usá-los
        apenas na preparação de propostas de pesquisa.
      </p>

      <h2>5. Uso adequado</h2>
      <p>
        Não é permitido usar o serviço para fins ilícitos, tentar acessar dados de outras contas ou sobrecarregar a infraestrutura.
        Contas que descumprirem estes termos podem ser suspensas.
      </p>

      <h2>6. Disponibilidade e mudanças</h2>
      <p>
        O serviço pode passar por mudanças, interrupções ou limites de uso. Avisaremos as alterações relevantes destes termos por esta
        página.
      </p>

      <h2>7. Contato</h2>
      <p><a href="mailto:sanvalebert@gmail.com">sanvalebert@gmail.com</a></p>
    </PaginaPublica>
  );
}
