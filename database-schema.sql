-- Bridge Database Schema (Supabase)

-- Conversations table
CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  participant_a UUID REFERENCES auth.users,
  participant_b UUID REFERENCES auth.users,
  title TEXT
);

-- Turns (messages) table
CREATE TABLE turns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  edited_at TIMESTAMPTZ,
  thread_id UUID,
  context_position INT,
  analysis JSONB
);

-- Relationship memory (constitution, discoveries, preferences)
CREATE TABLE relationship_memory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  type TEXT CHECK (type IN ('constitution', 'discovery', 'preference')),
  content TEXT NOT NULL,
  agreed_by UUID[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Health snapshots over time
CREATE TABLE health_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES conversations(id) ON DELETE CASCADE,
  metrics JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE turns ENABLE ROW LEVEL SECURITY;
ALTER TABLE relationship_memory ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_snapshots ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can see their conversations"
  ON conversations FOR SELECT
  USING (auth.uid() = participant_a OR auth.uid() = participant_b);

CREATE POLICY "Users can insert their conversations"
  ON conversations FOR INSERT
  WITH CHECK (auth.uid() = participant_a OR auth.uid() = participant_b);

CREATE POLICY "Users can see turns in their conversations"
  ON turns FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM conversations
      WHERE conversations.id = turns.conversation_id
      AND (conversations.participant_a = auth.uid() OR conversations.participant_b = auth.uid())
    )
  );

CREATE POLICY "Users can insert turns in their conversations"
  ON turns FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM conversations
      WHERE conversations.id = turns.conversation_id
      AND (conversations.participant_a = auth.uid() OR conversations.participant_b = auth.uid())
    )
  );

-- Indexes for performance
CREATE INDEX idx_turns_conversation ON turns(conversation_id);
CREATE INDEX idx_turns_thread ON turns(thread_id);
CREATE INDEX idx_memory_conversation ON relationship_memory(conversation_id);
CREATE INDEX idx_health_conversation ON health_snapshots(conversation_id);
