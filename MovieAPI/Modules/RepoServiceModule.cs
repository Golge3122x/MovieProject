using Autofac;
using Core.IRepository;
using Core.IService;
using Repository;
using Service;

namespace MovieAPI.Modules
{
    public class RepoServiceModule: Module
    {
        protected override void Load(ContainerBuilder builder)
        {
            //Repository
            builder.RegisterType<UserRepository>().As<IUserRepository>();
            builder.RegisterType<CategoryRepository>().As<ICategoryRepository>();

            //Service
            builder.RegisterType<UserService>().As<IUserService>();
            builder.RegisterType<CategoryService>().As<ICategoryService>();
        }
    }
}
