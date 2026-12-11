import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { AdminController } from './admin.controller'
import { AdminService } from './admin.service'
import { AdminUsersController } from './admin-users.controller'
import { AdminUsersService } from './admin-users.service'
import { AdminRolesController } from './admin-roles.controller'
import { AdminRolesService } from './admin-roles.service'
import { AdminPermissionsController } from './admin-permissions.controller'
import { AdminPermissionsService } from './admin-permissions.service'
import { AdminSurnamesController } from './admin-surnames.controller'
import { AdminSurnamesService } from './admin-surnames.service'
import { AdminClansController } from './admin-clans.controller'
import { AdminClansService } from './admin-clans.service'
import { AdminGenealogyPersonsController } from './admin-genealogy-persons.controller'
import { AdminGenealogyPersonsService } from './admin-genealogy-persons.service'
import { AdminClanBranchesController } from './admin-clan-branches.controller'
import { AdminClanBranchesService } from './admin-clan-branches.service'
import { AdminOrganizationsController } from './admin-organizations.controller'
import { AdminOrganizationsService } from './admin-organizations.service'
import { AdminEnterprisesController } from './admin-enterprises.controller'
import { AdminEnterprisesService } from './admin-enterprises.service'
import { AdminJobsController } from './admin-jobs.controller'
import { AdminJobsService } from './admin-jobs.service'
import { AdminBusinessProjectsController } from './admin-business-projects.controller'
import { AdminBusinessProjectsService } from './admin-business-projects.service'
import { AdminCharityProjectsController } from './admin-charity-projects.controller'
import { AdminCharityProjectsService } from './admin-charity-projects.service'
import { AdminEventsController } from './admin-events.controller'
import { AdminEventsService } from './admin-events.service'
import { AdminEventRegistrationsController } from './admin-event-registrations.controller'
import { AdminEventRegistrationsService } from './admin-event-registrations.service'
import { AdminPostsController } from './admin-posts.controller'
import { AdminPostsService } from './admin-posts.service'
import { AdminCommentsController } from './admin-comments.controller'
import { AdminCommentsService } from './admin-comments.service'
import { AdminReportsController } from './admin-reports.controller'
import { AdminReportsService } from './admin-reports.service'
import { AdminArticlesController } from './admin-articles.controller'
import { AdminNewsController } from './admin-news.controller'
import { AdminArticlesService } from './admin-articles.service'
import { AdminBannersController } from './admin-banners.controller'
import { AdminBannersService } from './admin-banners.service'
import { AdminNavigationController } from './admin-navigation.controller'
import { AdminNavigationService } from './admin-navigation.service'
import { AdminFriendLinksController } from './admin-friend-links.controller'
import { AdminFriendLinksService } from './admin-friend-links.service'
import { AdminNotificationsController } from './admin-notifications.controller'
import { AdminNotificationsService } from './admin-notifications.service'
import { AdminAuditLogsController } from './admin-audit-logs.controller'
import { AdminAuditLogsService } from './admin-audit-logs.service'
import { AdminSettingsController } from './admin-settings.controller'
import { AdminSettingsService } from './admin-settings.service'
import { AdminBackupsController } from './admin-backups.controller'
import { AdminBackupsService } from './admin-backups.service'

@Module({
  imports: [JwtModule],
  controllers: [
    AdminController,
    AdminUsersController,
    AdminRolesController,
    AdminPermissionsController,
    AdminSurnamesController,
    AdminClansController,
    AdminGenealogyPersonsController,
    AdminClanBranchesController,
    AdminOrganizationsController,
    AdminEnterprisesController,
    AdminJobsController,
    AdminBusinessProjectsController,
    AdminCharityProjectsController,
    AdminEventsController,
    AdminEventRegistrationsController,
    AdminPostsController,
    AdminCommentsController,
    AdminReportsController,
    AdminArticlesController,
    AdminNewsController,
    AdminBannersController,
    AdminNavigationController,
    AdminFriendLinksController,
    AdminNotificationsController,
    AdminAuditLogsController,
    AdminSettingsController,
    AdminBackupsController,
  ],
  providers: [
    AdminService,
    AdminUsersService,
    AdminRolesService,
    AdminPermissionsService,
    AdminSurnamesService,
    AdminClansService,
    AdminGenealogyPersonsService,
    AdminClanBranchesService,
    AdminOrganizationsService,
    AdminEnterprisesService,
    AdminJobsService,
    AdminBusinessProjectsService,
    AdminCharityProjectsService,
    AdminEventsService,
    AdminEventRegistrationsService,
    AdminPostsService,
    AdminCommentsService,
    AdminReportsService,
    AdminArticlesService,
    AdminBannersService,
    AdminNavigationService,
    AdminFriendLinksService,
    AdminNotificationsService,
    AdminAuditLogsService,
    AdminSettingsService,
    AdminBackupsService,
  ],
  exports: [
    AdminService,
    AdminUsersService,
    AdminRolesService,
    AdminPermissionsService,
    AdminSurnamesService,
    AdminClansService,
    AdminGenealogyPersonsService,
    AdminClanBranchesService,
    AdminOrganizationsService,
    AdminEnterprisesService,
    AdminJobsService,
    AdminBusinessProjectsService,
    AdminCharityProjectsService,
    AdminEventsService,
    AdminEventRegistrationsService,
    AdminPostsService,
    AdminCommentsService,
    AdminReportsService,
    AdminArticlesService,
    AdminBannersService,
    AdminNavigationService,
    AdminFriendLinksService,
    AdminNotificationsService,
    AdminAuditLogsService,
    AdminSettingsService,
    AdminBackupsService,
  ],
})
export class AdminModule {}
