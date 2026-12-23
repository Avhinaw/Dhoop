import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AiFlowService } from './ai-flow.service';
import { AiService } from './ai.service';
import { RagService } from './rag.service';

@Module({
  controllers: [AiController],
  providers: [AiService, AiFlowService, RagService],
  exports: [AiService, AiFlowService],
})
export class AiModule {}
