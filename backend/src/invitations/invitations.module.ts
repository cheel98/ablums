import { Module } from '@nestjs/common';
import { FamilyInvitationsController } from './invitations.controller';
import { FamilyInvitationsService } from './invitations.service';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [FamilyInvitationsController],
  providers: [FamilyInvitationsService],
  exports: [FamilyInvitationsService],
})
export class FamilyInvitationsModule {}
