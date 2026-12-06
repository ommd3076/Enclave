import { useEffect, useRef, useState } from 'react';
import { getTickets, revokeTicket } from '../../services/vaultApi';
import type { KerberosTicket } from '../../types/vault';
import { DhHandshakePanel } from './DhHandshakePanel';
import { TicketsTable } from './TicketsTable';

interface DhAndTicketsViewProps {
  focusSection: 'dh' | 'tickets';
  searchQuery: string;
  refreshToken: number;
  onOpenIssueModal: () => void;
  onVaultChanged: () => void;
}

export function DhAndTicketsView({
  focusSection,
  searchQuery,
  refreshToken,
  onOpenIssueModal,
  onVaultChanged,
}: DhAndTicketsViewProps) {
  const [tickets, setTickets] = useState<KerberosTicket[]>([]);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const ticketsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    getTickets().then((data) => {
      if (active) setTickets(data);
    });
    return () => {
      active = false;
    };
  }, [refreshToken]);

  useEffect(() => {
    if (focusSection === 'tickets' && ticketsRef.current) {
      ticketsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [focusSection]);

  const handleRevoke = async (ticketId: string) => {
    setRevokingId(ticketId);
    try {
      await revokeTicket(ticketId);
      setTickets(await getTickets());
      onVaultChanged();
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <DhHandshakePanel onThreatLogged={onVaultChanged} />
      <div ref={ticketsRef}>
        <TicketsTable
          tickets={tickets}
          searchQuery={searchQuery}
          revokingId={revokingId}
          onRevoke={handleRevoke}
          onOpenIssueModal={onOpenIssueModal}
        />
      </div>
    </div>
  );
}
